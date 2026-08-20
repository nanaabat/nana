"use client";

import { Ii1CollabInvitesPanel } from "@/components/feed/Ii1CollabInvitesPanel";
import { PortfolioFeed } from "@/components/feed/PortfolioFeed";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import type { ShapedExploreItem } from "@/lib/social/relationship-feed";

type Props = {
  items: ExploreFeedItem[] | ShapedExploreItem[];
  viewerHandle?: string | null;
  viewerSignedIn?: boolean;
  initialLikedIds?: string[];
  initialSavedIds?: string[];
  initialRepostedIds?: string[];
};

export function ExploreTimeMachineFeed({
  items,
  viewerHandle = null,
  viewerSignedIn = false,
  initialLikedIds,
  initialSavedIds,
  initialRepostedIds,
}: Props) {
  return (
    <section className="esi-explore-feed" aria-label="II.I feed">
      {viewerSignedIn ? <Ii1CollabInvitesPanel /> : null}
      <PortfolioFeed
        moments={items}
        emptyTitle="No public work yet"
        emptyBody="When designers publish moments, they appear here."
        feedContext="explore"
        viewerHandle={viewerHandle}
        viewerSignedIn={viewerSignedIn}
        initialLikedIds={initialLikedIds}
        initialSavedIds={initialSavedIds}
        initialRepostedIds={initialRepostedIds}
      />
    </section>
  );
}
