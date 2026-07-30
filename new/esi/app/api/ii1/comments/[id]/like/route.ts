import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { setCommentLiked } from "@/lib/db/ii1-comments";
import { notifyEngagementRecipient } from "@/lib/social/engagement-notify";

export const maxDuration = 60;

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

  const on = body.on === true || body.on === false ? body.on : null;
  if (on == null) {
    return jsonError(request, 400, {
      code: "invalid_body",
      message: "Need on (boolean)",
    });
  }

  try {
    const result = await setCommentLiked(user.id, commentId, on);

    if (on) {
      after(async () => {
        try {
          await notifyEngagementRecipient({
            recipientId: result.commentAuthorId,
            actorId: user.id,
            kind: "comment_like",
            targetId: result.momentId,
            targetKind: "moment",
          });
        } catch (err) {
          console.error("[comment-like] notify failed", err);
        }
      });
    }

    return jsonOk(request, {
      commentId,
      on: result.on,
      likeCount: result.likeCount,
      notifications_queued: on,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not update like";
    const status = message.includes("not found") ? 404 : 503;
    return jsonError(request, status, {
      code: "comment_like_failed",
      message,
    });
  }
}

