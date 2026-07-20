import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { deleteMomentComment } from "@/lib/db/ii1-comments";

export async function DELETE(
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

  try {
    const result = await deleteMomentComment({ commentId, actorId: user.id });
    return jsonOk(request, { ok: true, momentId: result.momentId });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not delete comment";
    const status = message.includes("Not allowed")
      ? 403
      : message.includes("not found")
        ? 404
        : 503;
    return jsonError(request, status, {
      code: "comments_delete_failed",
      message,
    });
  }
}

