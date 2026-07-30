import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { setCommentPinned } from "@/lib/db/ii1-comments";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to continue" });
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

  const pinned = body.pinned === true || body.pinned === false ? body.pinned : null;
  if (pinned == null) {
    return jsonError(request, 400, {
      code: "invalid_body",
      message: "Need pinned (boolean)",
    });
  }

  try {
    const result = await setCommentPinned({
      commentId,
      actorId: user.id,
      pinned,
    });
    return jsonOk(request, {
      commentId,
      pinned: result.pinned,
      momentId: result.momentId,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not update pin";
    const status =
      message.includes("Only the post author") || message.includes("Only top-level")
        ? 403
        : message.includes("not found")
          ? 404
          : 503;
    return jsonError(request, status, {
      code: "comment_pin_failed",
      message,
    });
  }
}

