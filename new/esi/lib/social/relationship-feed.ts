import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import type { Ii1Post } from "@/lib/morpho/post-formats";
import type { ViewerAuthorRelation } from "@/lib/social/relationship-types";

export type RelationMap = Map<string, ViewerAuthorRelation>;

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
  feedLens?: "counterview" | "devoted" | "circle" | null;
};

/** Annotate + reorder feed items for the viewer. */
export function shapeExploreFeedForViewer(
  items: ExploreFeedItem[],
  relationsByHandle: RelationMap,
): ShapedExploreItem[] {
  const annotated: ShapedExploreItem[] = items.map((item) => {
    const key = item.author.handle.toLowerCase();
    const viewerRelation = relationsByHandle.get(key) ?? "none";
    return {
      ...item,
      viewerRelation,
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
  return orderFeedByViewerRelation(annotated, relationsByHandle);
}

/**
 * Mutate II.I post presentation by viewer↔author relation.
 * Hater: strip process romance, counterview caption framing.
 * Lover: keep/emphasize process, devoted caption framing.
 */
export function applyRelationLensToPost(
  post: Ii1Post,
  relation: ViewerAuthorRelation,
): Ii1Post {
  if (relation === "hater") {
    const last = post.process[post.process.length - 1];
    const stripped = last ? [last] : [];
    return {
      ...post,
      process: stripped,
      caption: `Counterview · ${post.caption}`,
      aspect: post.aspect === "story" ? "portrait" : post.aspect,
    };
  }
  if (relation === "lover") {
    return {
      ...post,
      caption: `Devoted · ${post.caption}`,
    };
  }
  if (relation === "friend") {
    return {
      ...post,
      caption: `Circle · ${post.caption}`,
    };
  }
  return post;
}

export function relationCssModifier(relation: ViewerAuthorRelation): string {
  if (relation === "none" || relation === "following") return "";
  return ` ii1-post--rel-${relation}`;
}
