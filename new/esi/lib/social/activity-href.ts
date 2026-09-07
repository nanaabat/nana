import { getCommentById } from "@/lib/db/ii1-comments";
import { getMomentTarget } from "@/lib/db/ii1-reposts";
import { getProfileByUserId } from "@/lib/db/profiles";

export { activityHrefForNotification } from "@/lib/social/activity-href-path";

/** Resolve comment-target notifications to their parent moment id. */
export async function resolveMomentIdsForNotifications(
  rows: Array<{ targetId: string; targetKind: string }>,
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const commentIds = [
    ...new Set(
      rows
        .filter((r) => r.targetKind === "comment")
        .map((r) => r.targetId.trim())
        .filter(Boolean),
    ),
  ];
  await Promise.all(
    commentIds.map(async (id) => {
      try {
        const c = await getCommentById(id);
        if (c?.momentId) map.set(id, c.momentId);
      } catch {
        // ignore missing comments
      }
    }),
  );
  return map;
}

/** Resolve `/u/{handle}#ii1-post-{id}` permalinks for saved/liked activity rows. */
export async function momentPermalinkForIds(
  momentIds: string[],
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const unique = [...new Set(momentIds.map((id) => id.trim()).filter(Boolean))];
  await Promise.all(
    unique.map(async (momentId) => {
      try {
        const moment = await getMomentTarget(momentId);
        if (!moment?.userId) return;
        const profile = await getProfileByUserId(moment.userId);
        const handle = profile?.handle?.trim();
        if (!handle) return;
        map.set(momentId, `/u/${encodeURIComponent(handle)}#ii1-post-${encodeURIComponent(momentId)}`);
      } catch {
        // skip missing rows
      }
    }),
  );
  return map;
}
