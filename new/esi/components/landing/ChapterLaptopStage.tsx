"use client";

import { ChapterProductFrame } from "@/components/landing/ChapterProductFrame";
import { LANDING_CHAPTERS } from "@/lib/copy/chapters";
import { useEffect, useRef, useState, type ReactNode } from "react";

type Props = {
  activeIndex: number;
  beat: number;
  flopDirection?: number;
  renderScreen: (id: (typeof LANDING_CHAPTERS)[number]["id"], active: boolean, beat: number) => ReactNode;
};

/** One laptop for all chapters — screen slides flop on chapter change. */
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
    <ChapterProductFrame
      active
      beat={beat}
      chapterIndex={activeIndex}
      flopDirection={flopDirection}
      screenTone="dark"
      flipping={exitIndex !== null}
    >
      <div className="esi-chapters__screen-stack">
        {LANDING_CHAPTERS.map((chapter, i) => {
          const isActive = i === activeIndex;
          const isExiting = i === exitIndex;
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
              {renderScreen(chapter.id, isActive, isActive ? beat : 0)}
            </div>
          );
        })}
      </div>
    </ChapterProductFrame>
  );
}
