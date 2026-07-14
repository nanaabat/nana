"use client";

import { PortfolioFeed } from "@/components/feed/PortfolioFeed";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import type { ShapedExploreItem } from "@/lib/social/relationship-feed";

type Props = {
  items: ExploreFeedItem[] | ShapedExploreItem[];
  initialLikedIds?: string[];
  initialSavedIds?: string[];
  initialRepostedIds?: string[];
};

export function ExploreTimeMachineFeed({
  items,
  initialLikedIds,
  initialSavedIds,
  initialRepostedIds,
}: Props) {
  return (
    <section className="esi-explore-feed" aria-label="II.I feed">
      <PortfolioFeed
        moments={items}
        emptyTitle="No public work yet"
        emptyBody="When designers publish moments, they appear here."
        feedContext="explore"
        initialLikedIds={initialLikedIds}
        initialSavedIds={initialSavedIds}
        initialRepostedIds={initialRepostedIds}
      />
    </section>
  );
}
