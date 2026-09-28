"use client";

import type { CSSProperties, ReactNode } from "react";
import { LANDING_CHAPTERS } from "@/lib/copy/chapters";
import { chapterTabletTurn } from "@/lib/landing/chapter-tablet-motion";

type Props = {
  chapterIndex: number;
  beat: number;
  children?: ReactNode;
};

/**
 * ESI Time Machine premium in-iPad UI. Tablet + software spin together.
 */
export function ChapterTimeMachineShell({ chapterIndex, beat }: Props) {
  const chapter = LANDING_CHAPTERS[chapterIndex];
  if (!chapter) return null;

  const turn = chapterTabletTurn(beat);

  return (
    <div
      className="esi-chapters__tm-app esi-chapters__tm-app--in-tablet"
      data-chapter={chapter.id}
      style={
        {
          "--tm-turn": turn,
          "--tm-beat": beat,
        } as CSSProperties
      }
    >
      <div className="esi-chapters__tm-blank" aria-hidden />
    </div>
  );
}
