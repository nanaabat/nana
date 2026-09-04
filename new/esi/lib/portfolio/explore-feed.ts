import type { ProfileMoment } from "@/types/profile";
import type { ViewerAuthorRelation } from "@/lib/social/relationship-types";

export type ExploreFeedAuthor = {
  handle: string;
  displayName: string;
  avatarUrl?: string;
  /** Author auth user id (For You taste / less-like-this signals). */
  userId?: string;
  /** Paid / beta Time Machine tick. */
  timeMachineMark?: boolean;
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
  /** Present when this feed row is a following-like surfacing. */
  likedOfTargetId?: string;
  originalAuthorHandle?: string;
  /** Who reposted (feed edge actor). Original author stays in `author`. */
  repostedBy?: ExploreFeedAuthor;
  /** Who liked (following surfacing actor). Original author stays in `author`. */
  likedBy?: ExploreFeedAuthor;
  likes?: number;
  saves?: number;
  reposts?: number;
  forks?: number;
  comments?: number;
  /** True when the author appended a process stamp after the original publish. */
  processContinued?: boolean;
  /** Viewer may append process steps on this moment. */
  canAddProcess?: boolean;
  assignedLane?: number | null;
  viewerForkProjectId?: string;
  viewerZipStatus?: "open" | "accepted" | "declined" | "conflicted";
};

export type PortfolioFeedMoment = ProfileMoment & {
  author?: ExploreFeedAuthor;
  viewerRelation?: ViewerAuthorRelation;
  viewerFollowing?: boolean;
  feedLens?: ExploreFeedLens;
  repostOfTargetId?: string;
  likedOfTargetId?: string;
  originalAuthorHandle?: string;
  repostedBy?: ExploreFeedAuthor;
  likedBy?: ExploreFeedAuthor;
  likes?: number;
  saves?: number;
  reposts?: number;
  forks?: number;
  comments?: number;
  /** True when the author appended a process stamp after the original publish. */
  processContinued?: boolean;
  /** Viewer may append process steps on this moment. */
  canAddProcess?: boolean;
  assignedLane?: number | null;
  viewerForkProjectId?: string;
  viewerZipStatus?: "open" | "accepted" | "declined" | "conflicted";
};
