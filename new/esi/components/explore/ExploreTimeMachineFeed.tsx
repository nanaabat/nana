"use client";

import { useEffect } from "react";
import { Ii1CollabInvitesPanel } from "@/components/feed/Ii1CollabInvitesPanel";
import { PortfolioFeed } from "@/components/feed/PortfolioFeed";
import { notifyPhoneHomeReady } from "@/lib/ii1/phone-boot";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";
import type { ShapedExploreItem } from "@/lib/social/relationship-feed";

type Props = {
  items: ExploreFeedItem[] | ShapedExploreItem[];
  viewerHandle?: string | null;
  viewerSignedIn?: boolean;
  feedScope?: "all" | "following";
  initialLikedIds?: string[];
  initialSavedIds?: string[];
  initialRepostedIds?: string[];
};

export function ExploreTimeMachineFeed({
  items,
  viewerHandle = null,
  viewerSignedIn = false,
  feedScope = "all",
  initialLikedIds,
  initialSavedIds,
  initialRepostedIds,
}: Props) {
  useEffect(() => {
    notifyPhoneHomeReady();
  }, []);

  return (
    <section className="esi-explore-feed" aria-label="II.I feed">
      {viewerSignedIn ? <Ii1CollabInvitesPanel /> : null}
      <PortfolioFeed
        moments={items}
        emptyTitle={
          feedScope === "following" ? "No posts from people you follow yet" : "No public work yet"
        }
        emptyBody={
          feedScope === "following"
            ? "Follow designers to fill this tab."
            : "When designers publish moments, they appear here."
        }
        feedContext="explore"
        feedScope={feedScope}
        viewerHandle={viewerHandle}
        viewerSignedIn={viewerSignedIn}
        initialLikedIds={initialLikedIds}
        initialSavedIds={initialSavedIds}
        initialRepostedIds={initialRepostedIds}
      />
    </section>
  );
}
