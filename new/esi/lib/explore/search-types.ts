import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import type { Ii1Post } from "@/lib/morpho/post-formats";
import type { ShapedExploreItem } from "@/lib/social/relationship-feed";

export type SearchTileKind = "media" | "line";

export type SearchTile = {
  id: string;
  kind: SearchTileKind;
  postId: string;
  lineId?: string;
  title: string;
  caption?: string;
  handle: string;
  displayName?: string;
  avatarUrl?: string;
  src: string;
  aspect: Ii1Pin["aspect"];
  mediaKind?: Ii1Pin["mediaKind"];
  createdAt?: string;
  projectId?: string;
};

export type ExploreSearchFeedPage = {
  viewerSignedIn: boolean;
  items: ShapedExploreItem[];
  tiles: SearchTile[];
  posts: Ii1Post[];
  pins: Ii1Pin[];
  liked: string[];
  saved: string[];
  reposted: string[];
  offset: number;
  limit: number;
  hasMore: boolean;
  nextOffset: number | null;
};

export type ExploreSearchLinesPage = {
  tiles: SearchTile[];
  lines: Ii1ShippedLine[];
  offset: number;
  limit: number;
  hasMore: boolean;
  nextOffset: number | null;
};
