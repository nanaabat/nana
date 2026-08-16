import type { ProfileMoment } from "@/types/profile";
import type { ViewerAuthorRelation } from "@/lib/social/relationship-types";

export type ExploreFeedAuthor = {
  handle: string;
  displayName: string;
  avatarUrl?: string;
};

export type ExploreFeedLens = "counterview" | "devoted" | "circle" | null;

export type ExploreFeedItem = ProfileMoment & {
  author: ExploreFeedAuthor;
  viewerRelation?: ViewerAuthorRelation;
  /** True when viewer has a `following` edge to this author. */
  viewerFollowing?: boolean;
  feedLens?: ExploreFeedLens;
  /** Present when this feed row is a reshare. */
  repostOfTargetId?: string;
  /** Handle of the user who reshared (credit label: Reposted by @handle). */
  repostedByHandle?: string;
  /** Present when this feed row is a following-like surfacing. */
  likedOfTargetId?: string;
  originalAuthorHandle?: string;
  likes?: number;
  saves?: number;
  reposts?: number;
  forks?: number;
  comments?: number;
  /** True when the author appended a process stamp after the original publish. */
  processContinued?: boolean;
  /** Viewer may append process steps on this moment. */
  canAddProcess?: boolean;
};

export type PortfolioFeedMoment = ProfileMoment & {
  author?: ExploreFeedAuthor;
  viewerRelation?: ViewerAuthorRelation;
  viewerFollowing?: boolean;
  feedLens?: ExploreFeedLens;
  repostOfTargetId?: string;
  repostedByHandle?: string;
  likedOfTargetId?: string;
  originalAuthorHandle?: string;
  likes?: number;
  saves?: number;
  reposts?: number;
  forks?: number;
  comments?: number;
  /** True when the author appended a process stamp after the original publish. */
  processContinued?: boolean;
  /** Viewer may append process steps on this moment. */
  canAddProcess?: boolean;
};
