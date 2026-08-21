/**
 * Explore home feed ranking.
 * Score mixes recency + TTL decay, engagement, taste affinity, and relation bias.
 */

import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import {
  affinityBoost,
  feedSurfaceIso,
  feedTtlMultiplier,
  lessLikeThisPenalty,
} from "@/lib/social/feed-for-you";
import { relationSortBias, type RelationMap } from "@/lib/social/relationship-feed";
import type { ViewerAuthorRelation } from "@/lib/social/relationship-types";

const HOUR_MS = 3_600_000;

export type ExploreFeedTaste = {
  affinityByHandle?: Map<string, number> | null;
  lessAuthorIds?: Set<string> | null;
  /** When set, the viewer's own brand-new posts pin above engaged older cards. */
  viewerUserId?: string | null;
  /** Moments the viewer already lingered on (soft demotion, not hard hide). */
  seenMomentIds?: Set<string> | null;
};

export function exploreFeedScore(
  item: ExploreFeedItem,
  relation: ViewerAuthorRelation,
  nowMs = Date.now(),
  /** Small random offset so a pull-to-refresh reshuffles near-tied posts. */
  jitter = 0,
  taste?: ExploreFeedTaste | null,
): number {
  const surfaceIso = feedSurfaceIso(item);
  const created = Date.parse(surfaceIso) || nowMs;
  const ageHours = Math.max(0, (nowMs - created) / HOUR_MS);
  const ttl = feedTtlMultiplier(surfaceIso, nowMs);
  const recency = Math.exp(-ageHours / 36) * ttl;

  const likes = Number(item.likes ?? 0);
  const comments = Number(item.comments ?? 0);
  const saves = Number(item.saves ?? 0);
  const reposts = Number(item.reposts ?? 0);
  const engagement = Math.log1p(likes * 1.2 + comments * 1.8 + saves * 1.4 + reposts * 1.6);

  const hasProcess = Boolean(item.processStamps && item.processStamps.length > 0);
  const processBoost = hasProcess ? 0.45 : 0;
  const processDepth = Math.min(6, item.processStamps?.length ?? 0) * 0.06;
  const slideBoost = Math.min(4, item.mediaSlides?.length ?? 0) * 0.05;
  const mediaBoost = item.mediaUrl ? 0.2 : 0;
  const videoBoost = item.mediaKind === "video" ? 0.15 : 0;
  // Light nudge only: continued process should surface, not pin one post as the home landing.
  const continuedBoost = item.processContinued
    ? ageHours < 6
      ? 0.85
      : ageHours < 36
        ? 0.35
        : 0.1
    : 0;

  const relationBias = relationSortBias(relation) * 0.55;
  const followingBoost = item.viewerFollowing ? 0.45 : 0;
  const friendBoost = relation === "friend" ? 0.35 : 0;
  const handleKey = item.author?.handle?.toLowerCase() ?? "";
  const tasteBoost = affinityBoost(handleKey, taste?.affinityByHandle ?? null);
  const lessPenalty = lessLikeThisPenalty(item.author?.userId, taste?.lessAuthorIds ?? null);

  // Your own fresh publish must beat an older high-engagement card (lily problem).
  let ownFreshBoost = 0;
  const viewerId = taste?.viewerUserId?.trim();
  const authorId = item.author?.userId?.trim() || item.userId?.trim();
  if (viewerId && authorId && viewerId === authorId) {
    if (ageHours < 2) ownFreshBoost = 8;
    else if (ageHours < 12) ownFreshBoost = 4;
    else if (ageHours < 36) ownFreshBoost = 1.5;
  }

  // Already seen: push down so a hot card does not own home forever.
  // Skip demotion on the viewer's own fresh posts.
  let seenPenalty = 0;
  if (ownFreshBoost < 4 && taste?.seenMomentIds?.has(item.id)) {
    seenPenalty = -4.25;
  }

  return (
    recency * 4 +
    engagement * 0.85 +
    processBoost +
    processDepth +
    slideBoost +
    mediaBoost +
    videoBoost +
    continuedBoost +
    relationBias +
    followingBoost +
    friendBoost +
    tasteBoost +
    lessPenalty +
    ownFreshBoost +
    seenPenalty +
    jitter
  );
}

export function rankExploreFeedItems<T extends ExploreFeedItem>(
  items: T[],
  relationsByHandle?: RelationMap | null,
  nowMs = Date.now(),
  opts?: { reshuffle?: boolean; taste?: ExploreFeedTaste | null },
): T[] {
  const jitterById = new Map<string, number>();
  if (opts?.reshuffle) {
    for (const item of items) {
      jitterById.set(item.id, Math.random() * 1.25);
    }
  }
  return [...items].sort((a, b) => {
    const ra = relationsByHandle?.get(a.author?.handle?.toLowerCase() ?? "") ?? "none";
    const rb = relationsByHandle?.get(b.author?.handle?.toLowerCase() ?? "") ?? "none";
    const diff =
      exploreFeedScore(b, rb, nowMs, jitterById.get(b.id) ?? 0, opts?.taste) -
      exploreFeedScore(a, ra, nowMs, jitterById.get(a.id) ?? 0, opts?.taste);
    if (Math.abs(diff) > 0.0001) return diff;
    return feedSurfaceIso(b).localeCompare(feedSurfaceIso(a));
  });
}
