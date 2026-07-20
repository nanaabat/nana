import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createMomentComment,
  getCommentById,
  listCommentsForMoment,
} from "@/lib/db/ii1-comments";
import { getMomentTarget } from "@/lib/db/ii1-reposts";
import { notifyEngagementRecipient } from "@/lib/social/engagement-notify";

export const maxDuration = 60;

function isSyntheticTargetId(targetId: string): boolean {
  return (
    targetId.startsWith("ii1-demo-") ||
    targetId.startsWith("repost:") ||
    targetId.startsWith("like:")
  );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const momentId = (url.searchParams.get("momentId") ?? "").trim();
  if (!momentId) {
    return jsonError(request, 400, {
      code: "invalid_query",
      message: "Need momentId",
    });
  }
  if (isSyntheticTargetId(momentId)) {
    return jsonOk(request, {
      comments: [],
      momentAuthorId: null,
      viewerUserId: null,
      viewerIsAuthor: false,
    });
  }

  const user = await getCurrentUser();
  try {
    const { comments, momentAuthorId } = await listCommentsForMoment(momentId, user?.id);
    return jsonOk(request, {
      comments,
      momentAuthorId,
      viewerUserId: user?.id ?? null,
      viewerIsAuthor: Boolean(user?.id && momentAuthorId && user.id === momentAuthorId),
    });
  } catch (e) {
    return jsonError(request, 503, {
      code: "comments_list_failed",
      message: e instanceof Error ? e.message : "Could not load comments",
    });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to comment" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const momentId = typeof body.momentId === "string" ? body.momentId.trim() : "";
  const text = typeof body.body === "string" ? body.body : "";
  const parentId =
    typeof body.parentId === "string" && body.parentId.trim()
      ? body.parentId.trim()
      : null;

  if (!momentId || !text.trim()) {
    return jsonError(request, 400, {
      code: "invalid_body",
      message: "Need momentId and body",
    });
  }
  if (isSyntheticTargetId(momentId)) {
    return jsonError(request, 400, {
      code: "invalid_target",
      message: "Cannot comment on this item",
    });
  }

  try {
    const comment = await createMomentComment({
      momentId,
      authorId: user.id,
      body: text,
      parentId,
    });

    after(async () => {
      try {
        const moment = await getMomentTarget(momentId);
        if (!moment?.userId) return;

        if (parentId) {
          const parent = await getCommentById(parentId);
          const replyTarget =
            parent && parent.authorId !== user.id ? parent.authorId : null;
          if (replyTarget) {
            await notifyEngagementRecipient({
              recipientId: replyTarget,
              actorId: user.id,
              kind: "comment_reply",
              targetId: comment.id,
              targetKind: "comment",
            });
          }
          if (moment.userId !== user.id && moment.userId !== replyTarget) {
            await notifyEngagementRecipient({
              recipientId: moment.userId,
              actorId: user.id,
              kind: "comment",
              targetId: momentId,
              targetKind: "moment",
            });
          }
        } else if (moment.userId !== user.id) {
          await notifyEngagementRecipient({
            recipientId: moment.userId,
            actorId: user.id,
            kind: "comment",
            targetId: momentId,
            targetKind: "moment",
          });
        }
      } catch (err) {
        console.error("[comments] notify failed", err);
      }
    });

    return jsonOk(request, { comment, notifications_queued: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not post comment";
    const status =
      message.includes("not found") || message.includes("Cannot comment")
        ? 400
        : 503;
    return jsonError(request, status, {
      code: "comments_create_failed",
      message,
    });
  }
}
