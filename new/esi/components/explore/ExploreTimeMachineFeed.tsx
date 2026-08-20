"use client";

import { Suspense } from "react";
import { ExploreFeedScope } from "@/components/explore/ExploreFeedScope";
import { Ii1CollabInvitesPanel } from "@/components/feed/Ii1CollabInvitesPanel";
import { PortfolioFeed } from "@/components/feed/PortfolioFeed";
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
  const emptyBody =
    feedScope === "following"
      ? viewerSignedIn
        ? "Posts from people you follow will appear here."
        : "Sign in to see posts from people you follow."
      : "When designers publish moments, they appear here.";

  return (
    <section className="esi-explore-feed" aria-label="II.I feed">
      <Suspense fallback={null}>
        <ExploreFeedScope signedIn={viewerSignedIn} />
      </Suspense>
      {viewerSignedIn ? <Ii1CollabInvitesPanel /> : null}
      <PortfolioFeed
        moments={items}
        emptyTitle={feedScope === "following" ? "Nothing from people you follow yet" : "No public work yet"}
        emptyBody={emptyBody}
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
