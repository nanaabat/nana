/** Pure rules for II.I reposts (unit-tested). */

/** Max active reshare edges of your own public posts (MVP cap). */
export const MAX_SELF_REPOSTS = 5;

export type RepostTargetMoment = {
  id: string;
  userId: string;
  visibility: "public" | "private" | string;
};

export type RepostDecision =
  | { ok: true }
  | {
      ok: false;
      code: "not_found" | "not_public" | "self_repost_limit" | "invalid_target";
    };

export function assertCanRepost(opts: {
  viewerUserId: string;
  moment: RepostTargetMoment | null;
  /**
   * Count of the viewer's active self-repost edges (own moments only).
   * Required when the target is the viewer's own post and the edge is new.
   */
  selfRepostCount?: number;
}): RepostDecision {
  const { viewerUserId, moment } = opts;
  if (!moment?.id?.trim()) {
    return { ok: false, code: "not_found" };
  }
  if (!viewerUserId.trim()) {
    return { ok: false, code: "invalid_target" };
  }
  if (moment.visibility !== "public") {
    return { ok: false, code: "not_public" };
  }
  if (moment.userId === viewerUserId) {
    const count = opts.selfRepostCount ?? 0;
    if (count >= MAX_SELF_REPOSTS) {
      return { ok: false, code: "self_repost_limit" };
    }
  }
  return { ok: true };
}

/**
 * Whether a reshare row may appear in the viewer's Explore feed.
 *
 * Rules:
 * - Signed-out / no viewer: hide reshare rows (public originals still show).
 * - Never show a reshare on the reposter's own feed.
 * - Show when the viewer follows the reposter, or when the viewer is the original author.
 */
export function canViewerSeeRepost(opts: {
  viewerUserId: string | null | undefined;
  reposterUserId: string;
  originalAuthorUserId: string;
  viewerFollowsReposter: boolean;
}): boolean {
  const viewer = opts.viewerUserId?.trim() || "";
  if (!viewer) return false;
  if (viewer === opts.reposterUserId) return false;
  if (viewer === opts.originalAuthorUserId) return true;
  return opts.viewerFollowsReposter;
}

/** Synthetic feed id for a repost edge so cards stay unique in lists. */
export function repostFeedItemId(reposterUserId: string, targetId: string): string {
  return `repost:${reposterUserId}:${targetId}`;
}

export function parseRepostFeedItemId(
  id: string,
): { reposterUserId: string; targetId: string } | null {
  if (!id.startsWith("repost:")) return null;
  const rest = id.slice("repost:".length);
  const colon = rest.indexOf(":");
  if (colon <= 0) return null;
  const reposterUserId = rest.slice(0, colon);
  const targetId = rest.slice(colon + 1);
  if (!reposterUserId || !targetId) return null;
  return { reposterUserId, targetId };
}

/** Synthetic feed id for a following-like edge so cards stay unique in lists. */
export function likeFeedItemId(likerUserId: string, targetId: string): string {
  return `like:${likerUserId}:${targetId}`;
}

export function parseLikeFeedItemId(
  id: string,
): { likerUserId: string; targetId: string } | null {
  if (!id.startsWith("like:")) return null;
  const rest = id.slice("like:".length);
  const colon = rest.indexOf(":");
  if (colon <= 0) return null;
  const likerUserId = rest.slice(0, colon);
  const targetId = rest.slice(colon + 1);
  if (!likerUserId || !targetId) return null;
  return { likerUserId, targetId };
}
