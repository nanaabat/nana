/**
 * Similar-posts ranking for process fullscreen scroll.
 * Prefers same author + process posts, then caption/token overlap, then engagement.
 */

import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";

function tokenize(caption: string): Set<string> {
  return new Set(
    caption
      .toLowerCase()
      .replace(/[^a-z0-9\s#@]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length >= 3)
      .slice(0, 24),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const t of a) if (b.has(t)) inter += 1;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

export function similarPostScore(seed: ExploreFeedItem, candidate: ExploreFeedItem): number {
  if (seed.id === candidate.id) return -Infinity;
  const seedHandle = seed.author?.handle?.toLowerCase() ?? "";
  const candHandle = candidate.author?.handle?.toLowerCase() ?? "";
  const sameAuthor = seedHandle && seedHandle === candHandle ? 2.2 : 0;
  const seedProcess = Boolean(seed.processStamps?.length);
  const candProcess = Boolean(candidate.processStamps?.length);
  const processAffinity = seedProcess && candProcess ? 1.4 : candProcess ? 0.45 : 0;
  const sameProject =
    seed.projectId && candidate.projectId && seed.projectId === candidate.projectId ? 1.6 : 0;
  const tokenOverlap = jaccard(tokenize(seed.caption), tokenize(candidate.caption)) * 2.4;
  const mediaMatch =
    seed.mediaKind && candidate.mediaKind && seed.mediaKind === candidate.mediaKind ? 0.35 : 0;
  const engagement = Math.log1p(
    Number(candidate.likes ?? 0) +
      Number(candidate.comments ?? 0) * 1.4 +
      Number(candidate.saves ?? 0),
  );
  const ageHours = Math.max(0, (Date.now() - Date.parse(candidate.createdAt || "")) / 3_600_000);
  const recency = Math.exp(-ageHours / 72);
  return sameAuthor + processAffinity + sameProject + tokenOverlap + mediaMatch + engagement * 0.35 + recency;
}

export function rankSimilarPosts(
  seed: ExploreFeedItem,
  candidates: ExploreFeedItem[],
  limit = 12,
): ExploreFeedItem[] {
  return [...candidates]
    .map((c) => ({ c, score: similarPostScore(seed, c) }))
    .filter((x) => Number.isFinite(x.score) && x.score > -Infinity)
    .sort((a, b) => b.score - a.score || b.c.createdAt.localeCompare(a.c.createdAt))
    .slice(0, limit)
    .map((x) => x.c);
}
