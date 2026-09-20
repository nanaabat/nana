/** Mine Posts bento: engagement picks tile size on a 3-column scaffold. */

export type Ii1PostBentoSize = "sm" | "wide" | "tall" | "hero";

export type Ii1PostBentoEngagement = {
  id: string;
  likes?: number;
  comments?: number;
  reposts?: number;
  forks?: number;
  saves?: number;
};

const PACK = 5;

function count(n: unknown): number {
  const v = Math.floor(Number(n ?? 0));
  return Number.isFinite(v) && v > 0 ? v : 0;
}

/** likes + comments + reposts + forks + saves. Views do not count. */
export function engagementScore(post: Omit<Ii1PostBentoEngagement, "id">): number {
  return count(post.likes) + count(post.comments) + count(post.reposts) + count(post.forks) + count(post.saves);
}

/**
 * Keep list order. In each pack of 5, the unique highest score grows.
 * Tie on the lead: first id wins a wide tile so refresh stays still.
 * Strong lead (2x next, or next is 0 and score >= 2): 2x2 hero.
 * Smaller lead: even pack wide (2x1), odd pack tall (1x2).
 */
export function assignBentoSizesByScore(
  items: readonly { id: string; score: number }[],
): Ii1PostBentoSize[] {
  const sizes: Ii1PostBentoSize[] = items.map(() => "sm");
  for (let start = 0, pack = 0; start < items.length; start += PACK, pack += 1) {
    const end = Math.min(start + PACK, items.length);
    const ranked = items
      .slice(start, end)
      .map((item, offset) => ({
        index: start + offset,
        id: item.id,
        score: item.score,
      }))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.id !== b.id) return a.id < b.id ? -1 : 1;
        return a.index - b.index;
      });
    const top = ranked[0];
    const second = ranked[1];
    if (!top || top.score <= 0) continue;

    const secondScore = second?.score ?? 0;
    if (top.score === secondScore) {
      sizes[top.index] = "wide";
      continue;
    }

    if (top.score >= Math.max(2, secondScore * 2)) {
      sizes[top.index] = "hero";
      if (second && second.score > 0 && second.score > (ranked[2]?.score ?? 0)) {
        sizes[second.index] = "tall";
      }
    } else {
      sizes[top.index] = pack % 2 === 0 ? "wide" : "tall";
    }
  }
  return sizes;
}

export function assignPostBentoSizes(posts: readonly Ii1PostBentoEngagement[]): Ii1PostBentoSize[] {
  return assignBentoSizesByScore(posts.map((post) => ({ id: post.id, score: engagementScore(post) })));
}

export function postBentoCellClass(size: Ii1PostBentoSize): string {
  return size === "sm" ? "ii1-post-grid__cell" : `ii1-post-grid__cell ii1-post-grid__cell--${size}`;
}

/** Exported for tests: pack width stays 5 so scoring windows do not drift. */
export const POST_BENTO_PACK = PACK;
