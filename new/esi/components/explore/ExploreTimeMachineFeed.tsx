"use client";

import { useMemo, useState } from "react";
import { ChronicleRail } from "@/components/feed/ChronicleRail";
import { PortfolioFeed } from "@/components/feed/PortfolioFeed";
import {
  CHRONICLE_PHASES,
  chroniclePhaseForMoment,
  filterMomentsByPhase,
  type ChroniclePhase,
} from "@/lib/portfolio/chronicle-phases";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";

type Props = {
  items: ExploreFeedItem[];
};

export function ExploreTimeMachineFeed({ items }: Props) {
  const [activePhase, setActivePhase] = useState<ChroniclePhase | "ALL">("ALL");

  const phaseCounts = useMemo(() => {
    const counts: Partial<Record<ChroniclePhase, number>> = {};
    for (const m of items) {
      const phase = chroniclePhaseForMoment(m);
      counts[phase] = (counts[phase] ?? 0) + 1;
    }
    return counts;
  }, [items]);

  const filtered = useMemo(
    () => filterMomentsByPhase(items, activePhase),
    [items, activePhase],
  );

  return (
    <section className="esi-explore-feed" aria-labelledby="explore-feed-heading">
      <div className="esi-explore-feed__head">
        <h2 id="explore-feed-heading" className="esi-explore-feed__title">
          Time machine
        </h2>
        <p className="esi-explore-feed__lede">
          Public vaults, chronicle reels, photos, and notes from designers — scrub timelines and open
          profiles to go deeper.
        </p>
      </div>

      <ChronicleRail
        activePhase={activePhase}
        onPhaseChange={setActivePhase}
        momentCounts={phaseCounts}
      />

      <PortfolioFeed
        moments={filtered}
        emptyTitle={
          activePhase === "ALL"
            ? "No public work yet"
            : `No ${activePhase.toLowerCase()} moments in the feed`
        }
        emptyBody={
          activePhase === "ALL"
            ? "When designers publish vaults and moments, they appear here in chronological order."
            : `Try another Chronicle phase — ${CHRONICLE_PHASES.join(", ")}.`
        }
        showAuthor
      />
    </section>
  );
}
