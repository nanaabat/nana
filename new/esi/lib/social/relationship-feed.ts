import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import type { Ii1Post } from "@/lib/morpho/post-formats";
import { diversifyExploreFeed } from "@/lib/social/explore-feed-diversity";
import { rankExploreFeedItems } from "@/lib/social/explore-feed-rank";
import type { ViewerAuthorRelation } from "@/lib/social/relationship-types";

export type RelationMap = Map<string, ViewerAuthorRelation>;

/**
 * Relationship-aware feed matrix (viewer → author):
 *
 * | Relation | What the viewer sees from that author |
 * |----------|----------------------------------------|
 * | lover    | Full public posts + full process boards |
 * | friend   | Public posts + light process (teaser stamp) |
 * | hater    | Sparse posts only — no process boards |
 * | none/public / following-only | Standard public posts (no private tabs) |
 */
export type RelationFeedTier = "full_process" | "light_process" | "posts_only" | "standard";

export function relationFeedTier(relation: ViewerAuthorRelation): RelationFeedTier {
  switch (relation) {
    case "lover":
      return "full_process";
    case "friend":
      return "light_process";
    case "hater":
      return "posts_only";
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
 * Lovers float up; haters sink (still visible, but deprioritized).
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
  opts?: { reshuffle?: boolean },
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
  const ranked = rankExploreFeedItems(annotated, relationsByHandle, Date.now(), {
    reshuffle: opts?.reshuffle,
  }) as ShapedExploreItem[];
  return diversifyExploreFeed(ranked, 4);
}

/**
 * Mutate II.I post presentation by viewer↔author relation.
 * Lover: full process boards.
 * Friend: light process teaser (first stamp only).
 * Hater: posts only — strip all process.
 * None / following: leave public post as authored (standard).
 */
export function applyRelationLensToPost(
  post: Ii1Post,
  relation: ViewerAuthorRelation,
): Ii1Post {
  const tier = relationFeedTier(relation);
  if (tier === "posts_only") {
    return {
      ...post,
      process: [],
      viewerRelation: relation,
      feedLens: "counterview",
      aspect: post.aspect === "story" ? "portrait" : post.aspect,
    };
  }
  if (tier === "light_process") {
    const first = post.process[0];
    const teaser = first
      ? [
          {
            ...first,
            // Friend lens: primary type only (t1), first step
            options: first.options.slice(0, 1),
          },
        ]
      : [];
    return {
      ...post,
      process: teaser,
      viewerRelation: relation,
      feedLens: "circle",
    };
  }
  if (tier === "full_process") {
    return {
      ...post,
      viewerRelation: relation,
      feedLens: "devoted",
    };
  }
  return { ...post, viewerRelation: relation, feedLens: post.feedLens ?? null };
}

/** Whether the profile Process tab should show for a non-owner viewer. */
export function profileProcessTabVisible(relation: ViewerAuthorRelation, isOwner: boolean): boolean {
  if (isOwner) return true;
  const tier = relationFeedTier(relation);
  return tier === "full_process" || tier === "light_process";
}

export function relationCssModifier(relation: ViewerAuthorRelation): string {
  if (relation === "none" || relation === "following") return "";
  return ` ii1-post--rel-${relation}`;
}
