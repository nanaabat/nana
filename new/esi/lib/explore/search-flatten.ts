import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import type { SearchTile } from "@/lib/explore/search-types";
import { lineShareImageUrl } from "@/lib/ii1/line-share";
import { sanitizeLineBody } from "@/lib/ii1/shipped-lines";
import { exploreItemsToPins, type Ii1Pin } from "@/lib/morpho/ii1-pins";
import type { Ii1Post } from "@/lib/morpho/post-formats";
import { momentsToIi1Posts } from "@/lib/morpho/moment-to-ii1";
import { SEARCH_MAX_MEDIA_PER_POST, postsToSearchMediaPins, searchPinPostId } from "@/lib/morpho/posts-to-search-pins";
import type { ShapedExploreItem } from "@/lib/social/relationship-feed";

export function searchTileFromPin(pin: Ii1Pin): SearchTile {
  return {
    id: pin.id,
    kind: "media",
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

export function searchTileFromLine(line: Ii1ShippedLine): SearchTile {
  const handle = line.authorHandle ?? "unknown";
  const body = sanitizeLineBody(line.body);
  return {
    id: `line:${line.id}`,
    kind: "line",
    postId: line.id,
    lineId: line.id,
    title: body.slice(0, 96) || "Line",
    caption: body,
    handle,
    displayName: line.authorDisplayName ?? handle,
    avatarUrl: line.authorAvatarUrl ?? undefined,
    src: lineShareImageUrl(line.id, "wide"),
    aspect: "portrait",
    mediaKind: "image",
    createdAt: line.createdAt,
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
    const pins = postsToSearchMediaPins(posts, coverPins, SEARCH_MAX_MEDIA_PER_POST);
    return { tiles: pins.map(searchTileFromPin), posts, pins };
  } catch {
    return { tiles: [], posts: [], pins: [] };
  }
}

export function flattenLinesToSearchTiles(lines: Ii1ShippedLine[]): { tiles: SearchTile[]; pins: Ii1Pin[] } {
  const tiles = lines.map(searchTileFromLine);
  return { tiles, pins: tiles.map(searchTileToPin) };
}

export function searchTileToPin(tile: SearchTile): Ii1Pin {
  return {
    id: tile.id,
    title: tile.title,
    handle: tile.handle,
    src: tile.src,
    aspect: tile.aspect,
    mediaKind: tile.mediaKind,
    caption: tile.caption,
    displayName: tile.displayName,
    avatarUrl: tile.avatarUrl,
    createdAt: tile.createdAt,
    projectId: tile.projectId,
  };
}
