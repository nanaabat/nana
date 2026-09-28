import { getCurrentUser } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
import { jsonError } from "@/lib/api/http-error";
import { env } from "@/config/env";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { isFeatureEnabled } from "@/lib/features/flags";
import { heyDoodTeacherAllowed } from "@/lib/ooo/hey-dood-session";
import { heyDoodVisionAllowed } from "@/lib/ooo/hey-dood-vision";
import { resolveHeyDoodTts, synthesizeHeyDoodSpeech } from "@/lib/ooo/hey-dood-tts";

export const runtime = "nodejs";

/**
 * Neural reply audio. One sentence in, wav bytes out. Nothing is stored.
 * Same session gate as POST /api/dood/hey (device lease or bearer).
 * Hosts fall back to local speech when this returns 503.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user && isSupabaseConfigured()) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }

  const ring = user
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

  const config = resolveHeyDoodTts({
    tts: env.ESI_HEY_DOOD_TTS,
    ttsKey: env.ESI_HEY_DOOD_TTS_API_KEY,
    visionKey: env.ESI_HEY_DOOD_API_KEY,
    voice: env.ESI_HEY_DOOD_TTS_VOICE,
    model: env.ESI_HEY_DOOD_TTS_MODEL,
    base: env.ESI_HEY_DOOD_TTS_BASE,
  });
  if (!config) {
    return jsonError(request, 503, {
      code: "hey_dood_tts_unconfigured",
      message: "Hey Doud has no neural voice on this server.",
    });
  }

  let body: { text?: string };
  try {
    body = (await request.json()) as { text?: string };
  } catch {
    return jsonError(request, 400, { code: "bad_json", message: "Expected JSON." });
  }
  const text = String(body.text ?? "").trim().slice(0, 600);
  if (!text) {
    return jsonError(request, 400, { code: "empty", message: "Nothing to say." });
  }

  try {
    const wav = await synthesizeHeyDoodSpeech(config, text);
    return new Response(new Uint8Array(wav), {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return jsonError(request, 502, {
      code: "tts_failed",
      message: "The neural voice did not answer.",
    });
  }
}
