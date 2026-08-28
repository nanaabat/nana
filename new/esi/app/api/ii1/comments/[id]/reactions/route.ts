import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { setCommentReaction } from "@/lib/db/ii1-comment-reactions";
import { listAllowedDmReactionEmojis } from "@/lib/ii1/dm-reactions";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request) {
  return jsonOk(request, { emojis: listAllowedDmReactionEmojis() });
}

export async function POST(request: Request, context: RouteContext) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to react" });
  }
  const { id } = await context.params;
  const commentId = (id ?? "").trim();
  if (!commentId) {
    return jsonError(request, 400, { code: "invalid_id", message: "Need comment id" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const emoji = typeof body.emoji === "string" ? body.emoji.trim() : "";
  const on = body.on === true || body.on === false ? body.on : null;
  if (!emoji || on == null) {
    return jsonError(request, 400, {
      code: "invalid_body",
      message: "Need emoji and on (boolean)",
    });
  }

  try {
    const result = await setCommentReaction({
      commentId,
      userId: user.id,
      emoji,
      on,
    });
    return jsonOk(request, { commentId, ...result });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not update reaction";
    if (/not found/i.test(message)) {
      return jsonError(request, 404, { code: "not_found", message });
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
