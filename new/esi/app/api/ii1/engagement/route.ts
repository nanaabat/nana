import { after } from "next/server";
import { jsonError, jsonOk } from "@/lib/api/http-error";
import { getCurrentUser } from "@/lib/auth/session";
import {
  countEngagementForTargets,
  listLikedIds,
  listSavedIds,
  setLiked,
  setSaved,
} from "@/lib/db/ii1-engagement";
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
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Unauthorized" });
  }
  try {
    const [saved, liked] = await Promise.all([listSavedIds(user.id), listLikedIds(user.id)]);
    return jsonOk(request, { saved, liked });
  } catch (e) {
    return jsonError(request, 503, {
      code: "engagement_failed",
      message: e instanceof Error ? e.message : "Could not load engagement",
    });
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(request, 401, { code: "unauthorized", message: "Sign in to continue" });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonError(request, 400, { code: "invalid_json", message: "Invalid JSON body" });
  }

  const targetId = typeof body.targetId === "string" ? body.targetId.trim() : "";
  const kind = body.kind === "like" ? "like" : body.kind === "save" ? "save" : null;
  const on = body.on === true || body.on === false ? body.on : null;

  if (!targetId || !kind || on == null) {
    return jsonError(request, 400, {
      code: "invalid_body",
      message: "Need targetId, kind (like|save), and on (boolean)",
    });
  }

  if (isSyntheticTargetId(targetId)) {
    return jsonError(request, 400, {
      code: "invalid_target",
      message: "Cannot engage with this item",
    });
  }

  try {
    if (kind === "like") await setLiked(user.id, targetId, on);
    else await setSaved(user.id, targetId, on);

    if (on) {
      after(async () => {
        try {
          const moment = await getMomentTarget(targetId);
          if (!moment?.userId) return;
          await notifyEngagementRecipient({
            recipientId: moment.userId,
            actorId: user.id,
            kind,
            targetId,
            targetKind: "moment",
          });
        } catch (err) {
          console.error("[engagement] notify failed", err);
        }
      });
    }

    const countsMap = await countEngagementForTargets([targetId]);
    const counts = countsMap.get(targetId) ?? { likes: 0, saves: 0, reposts: 0, forks: 0 };

    return jsonOk(request, { targetId, kind, on, counts, notifications_queued: on });
  } catch (e) {
    return jsonError(request, 503, {
      code: "engagement_write_failed",
      message: e instanceof Error ? e.message : "Could not update",
    });
  }
}
