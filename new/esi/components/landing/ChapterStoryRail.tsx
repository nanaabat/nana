"use client";

import { LANDING_CHAPTERS } from "@/lib/copy/chapters";

type Props = {
  active: number;
  onSelect: (index: number) => void;
};

/** Tap-to-flip chapter control — scrolls the pinned stage to each beat. */
export function ChapterStoryRail({ active, onSelect }: Props) {
  return (
    <nav className="esi-landing__stories-chapter-rail" aria-label="Three chapters">
      <p className="esi-landing__stories-chapter-rail-hint">Flip through chapters</p>
      <div className="esi-landing__stories-chapter-pills" role="tablist">
        {LANDING_CHAPTERS.map((story, i) => (
          <button
            key={story.id}
            type="button"
            role="tab"
            className={`esi-landing__stories-chapter-pill${i === active ? " is-active" : ""}`}
            aria-selected={i === active}
            aria-controls={`story-${story.id}`}
            onClick={() => onSelect(i)}
          >
            <span className="esi-landing__stories-chapter-pill-num">{i + 1}</span>
            <span className="esi-landing__stories-chapter-pill-label">{story.railLabel}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
