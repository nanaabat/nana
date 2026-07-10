"use client";

import { PortfolioFeed } from "@/components/feed/PortfolioFeed";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";

type Props = {
  items: ExploreFeedItem[];
};

/** Public explore feed — social scroll only (no phase rails). */
export function ExploreTimeMachineFeed({ items }: Props) {
  return (
    <section className="esi-explore-feed" aria-labelledby="explore-feed-heading">
      <div className="esi-explore-feed__head">
        <h2 id="explore-feed-heading" className="esi-explore-feed__title">
          Feed
        </h2>
        <p className="esi-explore-feed__lede">
          Scroll what people are posting — photos, sketches, video, process.
        </p>
      </div>

      <PortfolioFeed
        moments={items}
        emptyTitle="Nothing in the feed yet"
        emptyBody="When people share moments, they show up here."
        feedContext="explore"
      />
    </section>
  );
}
