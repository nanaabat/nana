/**
 * II.I For You feed: IG/TikTok-style recency decay + viewer taste from likes/saves/dwell.
 * Following tab skips hard expiry (you asked to see people you follow longer).
 */

import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";

const DAY_MS = 86_400_000;

/** Full ranking weight while the post is "fresh" (like IG peak window). */
export const II1_FEED_PEAK_DAYS = 7;

/** Soft decay until this age; after peak, score tapers (still visible if engaging). */
export const II1_FEED_SOFT_TTL_DAYS = 30;

/** Drop from For You after this unless scope=following or viewer follows author. */
export const II1_FEED_HARD_TTL_DAYS = 90;

export type ViewerAuthorAffinity = Map<string, number>;

/** Surface time for ranking: create or later process continue. */
export function feedSurfaceIso(item: ExploreFeedItem): string {
  const createdAt = item.createdAt;
  const processUpdatedAt = item.processUpdatedAt;
  if (!processUpdatedAt) return createdAt;
  const created = Date.parse(createdAt);
  const updated = Date.parse(processUpdatedAt);
  if (!Number.isFinite(updated) || !Number.isFinite(created) || updated <= created) return createdAt;
  return processUpdatedAt;
}

export function feedAgeDays(iso: string, nowMs = Date.now()): number {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, (nowMs - t) / DAY_MS);
}

/**
 * Multiplier 0..1 applied to explore score after peak days.
 * Plants story-style expiry: older posts fade unless Following tab.
 */
export function feedTtlMultiplier(iso: string, nowMs = Date.now()): number {
  const age = feedAgeDays(iso, nowMs);
  if (age <= II1_FEED_PEAK_DAYS) return 1;
  if (age >= II1_FEED_HARD_TTL_DAYS) return 0;
  const span = II1_FEED_SOFT_TTL_DAYS - II1_FEED_PEAK_DAYS;
  if (span <= 0) return age < II1_FEED_SOFT_TTL_DAYS ? 0.5 : 0;
  if (age <= II1_FEED_SOFT_TTL_DAYS) {
    const t = (age - II1_FEED_PEAK_DAYS) / span;
    return 1 - t * 0.55;
  }
  const tail = II1_FEED_HARD_TTL_DAYS - II1_FEED_SOFT_TTL_DAYS;
  const t = (age - II1_FEED_SOFT_TTL_DAYS) / Math.max(1, tail);
  return Math.max(0, 0.45 * (1 - t));
}

/** Hard drop from For You pool (Following scope bypasses in explore-feed). */
export function passesForYouHardExpiry(iso: string, nowMs = Date.now()): boolean {
  return feedAgeDays(iso, nowMs) <= II1_FEED_HARD_TTL_DAYS;
}

export function affinityBoost(handle: string | undefined, affinity: ViewerAuthorAffinity | null): number {
  if (!affinity || !handle) return 0;
  const score = affinity.get(handle.toLowerCase()) ?? 0;
  return Math.min(1.2, score * 1.4);
}

/** Taste downrank from explicit "less" signals (not legacy stance edges). */
export function lessLikeThisPenalty(
  authorUserId: string | undefined,
  lessAuthorIds: Set<string> | null,
): number {
  if (!lessAuthorIds || !authorUserId) return 0;
  return lessAuthorIds.has(authorUserId) ? -1.25 : 0;
}
