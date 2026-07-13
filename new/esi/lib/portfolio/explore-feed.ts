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
  feedLens?: ExploreFeedLens;
};

export type PortfolioFeedMoment = ProfileMoment & {
  author?: ExploreFeedAuthor;
  viewerRelation?: ViewerAuthorRelation;
  feedLens?: ExploreFeedLens;
};
