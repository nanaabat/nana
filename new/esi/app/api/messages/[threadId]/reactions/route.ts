import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { listAllowedDmReactionEmojis } from "@/lib/db/esi-dm-reactions";
import { setLineMessageReaction } from "@/lib/db/line-reactions";

type RouteContext = { params: Promise<{ threadId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  const { threadId } = await context.params;
  if (!threadId?.trim()) {
    return jsonError(request, 400, { code: "thread_required", message: "threadId required" });
  }
  return jsonOk(request, { emojis: listAllowedDmReactionEmojis() });
}

export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in required" });
  }
  const { threadId } = await context.params;
  if (!threadId?.trim()) {
    return jsonError(request, 400, { code: "thread_required", message: "threadId required" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const messageId = typeof body.messageId === "string" ? body.messageId.trim() : "";
  const emoji = typeof body.emoji === "string" ? body.emoji.trim() : "";
  const on = body.on === true || body.on === false ? body.on : null;

  if (!messageId || !emoji || on == null) {
    return jsonError(request, 400, {
      code: "invalid_body",
      message: "Need messageId, emoji, and on (boolean)",
    });
  }

  try {
    const result = await setLineMessageReaction({
      threadId,
      messageId,
      userId: user.id,
      email: user.email,
      emoji,
      on,
    });
    return jsonOk(request, { messageId, ...result });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not update reaction";
    if (/forbidden/i.test(message)) {
      return jsonError(request, 403, { code: "forbidden", message: "Not a participant" });
    }
    if (/unsupported/i.test(message)) {
      return jsonError(request, 400, { code: "invalid_emoji", message });
    }
    if (/migrated/i.test(message)) {
      return jsonError(request, 503, { code: "reactions_unavailable", message });
    }
    return jsonError(request, 503, { code: "reaction_failed", message });
  }
}
