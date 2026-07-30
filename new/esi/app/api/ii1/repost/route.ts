import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import { countEngagementForTargets } from "@/lib/db/ii1-engagement";
import { getMomentTarget, listRepostedIds, setRepost } from "@/lib/db/ii1-reposts";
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
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  try {
    const reposted = await listRepostedIds(user.id);
    return jsonOk(request, { reposted });
  } catch (e) {
    return jsonError(request, 503, {
      code: "repost_list_failed",
      message: e instanceof Error ? e.message : "Could not load reposts",
    });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to repost" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const targetId = typeof body.targetId === "string" ? body.targetId.trim() : "";
  const on = body.on === true || body.on === false ? body.on : true;

  if (!targetId) {
    return jsonError(request, 400, {
      code: "invalid_body",
      message: "Need targetId",
    });
  }

  if (isSyntheticTargetId(targetId)) {
    return jsonError(request, 400, {
      code: "invalid_target",
      message: "Cannot repost this item",
    });
  }

  try {
    const result = await setRepost(user.id, targetId, on);

    if (on) {
      after(async () => {
        try {
          const moment = await getMomentTarget(targetId);
          if (!moment?.userId) return;
          await notifyEngagementRecipient({
            recipientId: moment.userId,
            actorId: user.id,
            kind: "repost",
            targetId,
            targetKind: "moment",
          });
        } catch (err) {
          console.error("[repost] notify failed", err);
        }
      });
    }

    const countsMap = await countEngagementForTargets([targetId]);
    const counts = countsMap.get(targetId) ?? { likes: 0, saves: 0, reposts: 0, forks: 0 };

    return jsonOk(request, { targetId, ...result, counts, notifications_queued: on });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Could not repost";
    if (/own posts|not public|not found|for now/i.test(message)) {
      return jsonError(request, 400, { code: "repost_rejected", message });
    }
    return jsonError(request, 503, { code: "repost_failed", message });
  }
}
