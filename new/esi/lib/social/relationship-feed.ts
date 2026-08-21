import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import type { Ii1Post } from "@/lib/morpho/post-formats";
import { diversifyExploreFeed } from "@/lib/social/explore-feed-diversity";
import { rankExploreFeedItems, type ExploreFeedTaste } from "@/lib/social/explore-feed-rank";
import type { ViewerAuthorRelation } from "@/lib/social/relationship-types";

export type RelationMap = Map<string, ViewerAuthorRelation>;

/**
 * Relationship-aware feed matrix (viewer → author):
 *
 * | Relation | What the viewer sees from that author |
 * |----------|----------------------------------------|
 * | lover / friend / following / none | Full public posts + full S×T process |
 * | hater | Full process, ranked lower, grayscale lens |
 * | owner (any) | Full matrix on own posts |
 */
export type RelationFeedTier = "full_process" | "light_process" | "posts_only" | "standard";

export function relationFeedTier(relation: ViewerAuthorRelation): RelationFeedTier {
  switch (relation) {
    case "lover":
    case "friend":
    case "hater":
    case "following":
    case "none":
      return "full_process";
    default:
      return "standard";
  }
}

/** Resolve the strongest relation for feed shaping (stance > following). */
export function resolveViewerAuthorRelation(opts: {
  following: boolean;
  stance: "friend" | "hater" | "lover" | null;
}): ViewerAuthorRelation {
  if (opts.stance) return opts.stance;
  if (opts.following) return "following";
  return "none";
}

/**
 * Sort key bias by relation.
 * Lovers float up; legacy hater stance sinks (ranking only, not content stripping).
 */
export function relationSortBias(relation: ViewerAuthorRelation): number {
  switch (relation) {
    case "lover":
      return 2;
    case "friend":
      return 1;
    case "following":
      return 0.5;
    case "hater":
      return -2;
    default:
      return 0;
  }
}

/** Shape explore feed order for the signed-in viewer. */
export function orderFeedByViewerRelation<T extends { author?: { handle?: string }; createdAt: string }>(
  items: T[],
  relationsByHandle: RelationMap,
): T[] {
  return [...items].sort((a, b) => {
    const ra = relationsByHandle.get(a.author?.handle?.toLowerCase() ?? "") ?? "none";
    const rb = relationsByHandle.get(b.author?.handle?.toLowerCase() ?? "") ?? "none";
    const bias = relationSortBias(rb) - relationSortBias(ra);
    if (bias !== 0) return bias;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export type ShapedExploreItem = ExploreFeedItem & {
  viewerRelation: ViewerAuthorRelation;
  viewerFollowing?: boolean;
  feedLens?: "counterview" | "devoted" | "circle" | null;
};

/** Annotate + reorder feed items for the viewer. */
export function shapeExploreFeedForViewer(
  items: ExploreFeedItem[],
  relationsByHandle: RelationMap,
  followingByHandle?: Map<string, boolean>,
  opts?: {
    reshuffle?: boolean;
    taste?: ExploreFeedTaste | null;
    viewerUserId?: string | null;
    /** Following tab: near-chrono, not For You rank. */
    mode?: "for_you" | "following";
  },
): ShapedExploreItem[] {
  const annotated: ShapedExploreItem[] = items.map((item) => {
    const key = item.author.handle.toLowerCase();
    const viewerRelation = relationsByHandle.get(key) ?? "none";
    return {
      ...item,
      viewerRelation,
      viewerFollowing: followingByHandle?.get(key) ?? viewerRelation === "following",
      feedLens:
        viewerRelation === "hater"
          ? "counterview"
          : viewerRelation === "lover"
            ? "devoted"
            : viewerRelation === "friend"
              ? "circle"
              : null,
    };
  });

  if (opts?.mode === "following") {
    return orderFeedByViewerRelation(annotated, relationsByHandle) as ShapedExploreItem[];
  }

  const taste: ExploreFeedTaste | null = {
    ...(opts?.taste ?? {}),
    viewerUserId: opts?.viewerUserId ?? opts?.taste?.viewerUserId ?? null,
  };
  const ranked = rankExploreFeedItems(annotated, relationsByHandle, Date.now(), {
    reshuffle: opts?.reshuffle,
    taste,
  }) as ShapedExploreItem[];
  return diversifyExploreFeed(ranked, 4);
}

/**
 * Mutate II.I post presentation by viewer↔author relation.
 * Keep the full S×T process on every feed card. Lenses only change rank and chrome.
 */
export function applyRelationLensToPost(
  post: Ii1Post,
  relation: ViewerAuthorRelation,
  opts?: { isOwner?: boolean },
): Ii1Post {
  const feedLens =
    opts?.isOwner
      ? post.feedLens ?? null
      : relation === "hater"
        ? "counterview"
        : relation === "lover"
          ? "devoted"
          : relation === "friend"
            ? "circle"
            : post.feedLens ?? null;
  return { ...post, viewerRelation: relation, feedLens };
}

/** Whether the profile Process tab should show for a non-owner viewer. */
export function profileProcessTabVisible(relation: ViewerAuthorRelation, isOwner: boolean): boolean {
  if (isOwner) return true;
  return relation === "lover" || relation === "friend";
}

export function relationCssModifier(relation: ViewerAuthorRelation): string {
  if (relation === "none" || relation === "following") return "";
  return ` ii1-post--rel-${relation}`;
}
