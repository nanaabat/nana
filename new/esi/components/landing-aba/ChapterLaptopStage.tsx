"use client";

import { ChapterTabletFrame } from "@/components/landing-aba/ChapterTabletFrame";
import { ChapterTimeMachineShell } from "@/components/landing-aba/ChapterTimeMachineShell";
import { LANDING_CHAPTERS } from "@/lib/copy/chapters";
import { useEffect, useRef, useState, type ReactNode } from "react";

type Props = {
  activeIndex: number;
  beat: number;
  flopDirection?: number;
  renderScreen: (id: (typeof LANDING_CHAPTERS)[number]["id"], active: boolean, beat: number) => ReactNode;
};

/** iPad is the hardware — Time Machine software lives on screen; they turn together. */
export function ChapterLaptopStage({ activeIndex, beat, flopDirection = 1, renderScreen }: Props) {
  const prevIndex = useRef(activeIndex);
  const [exitIndex, setExitIndex] = useState<number | null>(null);

  useEffect(() => {
    if (prevIndex.current === activeIndex) return;
    setExitIndex(prevIndex.current);
    prevIndex.current = activeIndex;
    const t = window.setTimeout(() => setExitIndex(null), 760);
    return () => window.clearTimeout(t);
  }, [activeIndex]);

  return (
    <ChapterTabletFrame
      active
      beat={beat}
      chapterIndex={activeIndex}
      flopDirection={flopDirection}
      flipping={exitIndex !== null}
    >
      <div className="esi-chapters__screen-stack">
        {LANDING_CHAPTERS.map((chapter, i) => {
          const isActive = i === activeIndex;
          const isExiting = i === exitIndex;
          const chapterBeat = isActive ? beat : 0;
          return (
            <div
              key={chapter.id}
              className={[
                "esi-chapters__screen-slide",
                isActive ? "is-active" : "",
                isExiting ? "is-exiting" : "",
                i < activeIndex && !isExiting ? "is-past" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-hidden={!isActive}
            >
              <ChapterTimeMachineShell chapterIndex={i} beat={chapterBeat}>
                {renderScreen(chapter.id, isActive, chapterBeat)}
              </ChapterTimeMachineShell>
            </div>
          );
        })}
      </div>
    </ChapterTabletFrame>
  );
}
