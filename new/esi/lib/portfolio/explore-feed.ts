import type { ProfileMoment } from "@/types/profile";

export type ExploreFeedAuthor = {
  handle: string;
  displayName: string;
  avatarUrl?: string;
};

export type ExploreFeedItem = ProfileMoment & {
  author: ExploreFeedAuthor;
};

export type PortfolioFeedMoment = ProfileMoment & {
  author?: ExploreFeedAuthor;
};
