import { exploreItemsToPins } from "@/lib/morpho/ii1-pins";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import type { Ii1Post } from "@/lib/morpho/post-formats";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import { postsToSearchMediaPins, searchPinPostId } from "@/lib/morpho/posts-to-search-pins";
import type { ShapedExploreItem } from "@/lib/social/relationship-feed";
import type { SearchTile } from "@/lib/explore/search-types";

function searchTileFromPin(pin: Ii1Pin): SearchTile {
  return {
    id: pin.id,
    postId: searchPinPostId(pin),
    title: pin.title,
    caption: pin.caption,
    handle: pin.handle,
    displayName: pin.displayName,
    avatarUrl: pin.avatarUrl,
    src: pin.src,
    aspect: pin.aspect,
    mediaKind: pin.mediaKind,
    createdAt: pin.createdAt,
    projectId: pin.projectId,
  };
}

export function flattenExploreItemsToSearchTiles(items: ShapedExploreItem[]): {
  tiles: SearchTile[];
  posts: Ii1Post[];
  pins: Ii1Pin[];
} {
  try {
    const posts = momentsToIi1Posts(items);
    const coverPins = exploreItemsToPins(items);
    const pins = postsToSearchMediaPins(posts, coverPins);
    return { tiles: pins.map(searchTileFromPin), posts, pins };
  } catch {
    return { tiles: [], posts: [], pins: [] };
  }
}
