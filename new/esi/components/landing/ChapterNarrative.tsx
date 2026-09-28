"use client";

import type { CSSProperties } from "react";
import type { ChapterStory } from "@/lib/copy/chapters";

type Props = {
  story: ChapterStory;
  active: boolean;
  beat: number;
};

/** Apple Neo style chapter copy. Accent headline left, body beside the hero. */
export function ChapterNarrative({ story, active, beat }: Props) {
  const reveal = active ? Math.min(1, 0.2 + beat * 1.1) : 0;

  return (
    <div
      className={`esi-chapters__copy esi-chapters__copy--${story.tone}${active ? " is-active" : ""}`}
      style={{ "--reveal": reveal } as CSSProperties}
      aria-labelledby={`story-heading-${story.id}`}
    >
      <p className="esi-chapters__kicker">{story.kicker}</p>
      <h3 className="esi-chapters__headline" id={`story-heading-${story.id}`}>
        {story.headline}
      </h3>
      <p className="esi-chapters__body">{story.body}</p>
    </div>
  );
}
