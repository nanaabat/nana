import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { env } from "@/config/env";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { isFeatureEnabled } from "@/lib/features/flags";
import { heyDoodTeacherAllowed } from "@/lib/ooo/hey-dood-session";
import {
  extractVisionJson,
  heyDoodVisionAllowed,
  heyDoodVisionPrompt,
  parseHeyDoodVisionLesson,
  parseHeyDoodWorkContext,
} from "@/lib/ooo/hey-dood-vision";
import { pickHeyDoudVisionModel } from "@/lib/ooo/hey-dood-stt";

export const runtime = "nodejs";

const MAX_IMAGE_CHARS = 1_600_000;

type HeyBody = {
  host?: string;
  utterance?: string;
  image_base64?: string;
  image_media_type?: string;
  /** OOO memory layer summary from the host: vault, sheet, last Seal, recent moments. */
  context?: unknown;
};

/**
 * Our vision teacher. One screen, one question, no stored image.
 * Requires a signed-in Dood session. The hey_dood ring or ESI_HEY_DOOD=1 must allow it.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const ring =
    user
      ? await isFeatureEnabled("hey_dood", { userId: user.id, email: user.email })
      : { allowed: false };
  const staff = user?.email ? await isEmailAdmin(user.email) : false;
  const plan = user?.id ? await resolvePlanForUser(user.id, user.email) : "free";
  if (
    !heyDoodVisionAllowed({
      ringAllowed: heyDoodTeacherAllowed({
        ringAllowed: ring.allowed,
        plan,
        isStaff: staff,
      }),
      devSwitch: env.ESI_HEY_DOOD === "1",
    })
  ) {
    return jsonError(request, 403, {
      code: "hey_dood_protected",
      message: "Hey Doud is protected until the teacher is turned on.",
    });
  }

  const key = env.ESI_HEY_DOOD_API_KEY.trim();
  if (!key) {
    return jsonError(request, 503, {
      code: "hey_dood_unconfigured",
      message: "Hey Doud has no vision model key on this server.",
    });
  }

  let body: HeyBody;
  try {
    body = (await request.json()) as HeyBody;
  } catch {
    return jsonError(request, 400, { code: "bad_json", message: "Expected JSON." });
  }

  const host = body.host === "illustrator" ? "illustrator" : "rhino";
  const utterance = String(body.utterance ?? "").trim().slice(0, 400);
  if (!utterance) {
    return jsonError(request, 400, { code: "empty", message: "Say what you are stuck on." });
  }

  const image = typeof body.image_base64 === "string" ? body.image_base64.trim() : "";
  if (image.length > MAX_IMAGE_CHARS) {
    return jsonError(request, 413, { code: "image_too_large", message: "Screen image is too large." });
  }
  const mediaType = body.image_media_type === "image/png" ? "image/png" : "image/jpeg";

  const fastModel = env.ESI_HEY_DOOD_MODEL.trim() || "gpt-4o-mini";
  const deepModel = env.ESI_HEY_DOOD_DEEP_MODEL.trim() || fastModel;
  const model = pickHeyDoudVisionModel(utterance, fastModel, deepModel);
  const base = (env.ESI_HEY_DOOD_API_BASE.trim() || "https://api.openai.com/v1").replace(/\/+$/, "");
  const context = parseHeyDoodWorkContext(body.context);
  const content: Array<Record<string, unknown>> = [
    { type: "text", text: heyDoodVisionPrompt(host, utterance, context) },
  ];
  if (image) {
    content.push({
      type: "image_url",
      image_url: { url: `data:${mediaType};base64,${image}` },
    });
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 400,
        messages: [{ role: "user", content }],
      }),
    });
  } catch {
    return jsonError(request, 502, { code: "vision_unreachable", message: "The vision model did not answer." });
  }

  if (!upstream.ok) {
    return jsonError(request, 502, { code: "vision_failed", message: "The vision model did not answer." });
  }

  const payload = (await upstream.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = payload.choices?.[0]?.message?.content ?? "";
  const lesson = parseHeyDoodVisionLesson(extractVisionJson(text), host);
  if (!lesson) {
    return jsonError(request, 502, { code: "vision_unreadable", message: "The vision model reply was not a lesson." });
  }
  return jsonOk(request, lesson);
}
