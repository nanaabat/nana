/** Pure rules for II.I reposts (unit-tested). */

export type RepostTargetMoment = {
  id: string;
  userId: string;
  visibility: "public" | "private" | string;
};

export type RepostDecision =
  | { ok: true }
  | { ok: false; code: "not_found" | "not_public" | "self_repost" | "invalid_target" };

export function assertCanRepost(opts: {
  viewerUserId: string;
  moment: RepostTargetMoment | null;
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
    return { ok: false, code: "self_repost" };
  }
  return { ok: true };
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
