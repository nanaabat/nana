/**
 * Explore home feed ranking.
 * Score mixes recency, engagement, process richness, and viewer relation bias.
 */

import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import { relationSortBias, type RelationMap } from "@/lib/social/relationship-feed";
import type { ViewerAuthorRelation } from "@/lib/social/relationship-types";

const HOUR_MS = 3_600_000;

export function exploreFeedScore(
  item: ExploreFeedItem,
  relation: ViewerAuthorRelation,
  nowMs = Date.now(),
): number {
  const created = Date.parse(item.createdAt) || nowMs;
  const ageHours = Math.max(0, (nowMs - created) / HOUR_MS);
  const recency = Math.exp(-ageHours / 36);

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
  const continuedBoost = item.processContinued ? 0.4 : 0;

  const relationBias = relationSortBias(relation) * 0.55;
  const followingBoost = item.viewerFollowing ? 0.35 : 0;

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
    followingBoost
  );
}

export function rankExploreFeedItems<T extends ExploreFeedItem>(
  items: T[],
  relationsByHandle?: RelationMap | null,
  nowMs = Date.now(),
): T[] {
  return [...items].sort((a, b) => {
    const ra = relationsByHandle?.get(a.author?.handle?.toLowerCase() ?? "") ?? "none";
    const rb = relationsByHandle?.get(b.author?.handle?.toLowerCase() ?? "") ?? "none";
    const diff = exploreFeedScore(b, rb, nowMs) - exploreFeedScore(a, ra, nowMs);
    if (Math.abs(diff) > 0.0001) return diff;
    return b.createdAt.localeCompare(a.createdAt);
  });
}
