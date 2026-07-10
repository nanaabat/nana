"use client";

import { PortfolioFeed } from "@/components/feed/PortfolioFeed";
import { II1_BRAND } from "@/lib/morpho/post-formats";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";

type Props = {
  items: ExploreFeedItem[];
};

export function ExploreTimeMachineFeed({ items }: Props) {
  return (
    <section className="esi-explore-feed" aria-labelledby="explore-feed-heading">
      <div className="esi-explore-feed__head">
        <p className="esi-explore-feed__mark">{II1_BRAND.mark}</p>
        <h2 id="explore-feed-heading" className="esi-explore-feed__title">
          Feed
        </h2>
        <p className="esi-explore-feed__lede">
          Finished work up front — slide the process rail for design and behind the scenes.
        </p>
      </div>

      <PortfolioFeed
        moments={items}
        emptyTitle="No public work yet"
        emptyBody="When designers publish moments, they appear here. Until then, explore the II.I card with demo process lanes."
        feedContext="explore"
        prependDemo
      />
    </section>
  );
}
