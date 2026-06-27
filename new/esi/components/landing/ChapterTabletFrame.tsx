"use client";

import type { CSSProperties, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { chapterTabletTurn } from "@/lib/landing/chapter-tablet-motion";

type Props = {
  active: boolean;
  beat: number;
  chapterIndex: number;
  flopDirection?: number;
  flipping?: boolean;
  children: ReactNode;
};

/** iPad Pro — Image 1 (edge) scrolls to Image 3 (face). */
export function ChapterTabletFrame({
  active,
  beat,
  chapterIndex,
  flopDirection = 1,
  flipping = false,
  children,
}: Props) {
  const turn = active ? chapterTabletTurn(beat) : 0;
  const reveal = active ? Math.min(1, 0.04 + turn * 0.96) : 0;
  const prevChapter = useRef(chapterIndex);
  const [flopping, setFlopping] = useState(false);
  const [dir, setDir] = useState(flopDirection);

  useEffect(() => {
    if (prevChapter.current === chapterIndex) return;
    setDir(chapterIndex > prevChapter.current ? 1 : -1);
    setFlopping(true);
    prevChapter.current = chapterIndex;
    const t = window.setTimeout(() => setFlopping(false), 820);
    return () => window.clearTimeout(t);
  }, [chapterIndex]);

  const isFlipping = flopping || flipping;

  return (
    <div
      className={[
        "esi-chapters__tablet-scene",
        active ? "is-active" : "",
        isFlipping ? "is-flipping" : "",
        turn < 0.08 ? "is-edge" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-chapter={chapterIndex}
      data-flop-dir={dir}
      style={
        {
          "--tablet-reveal": reveal,
          "--tablet-turn": turn,
          "--flop-dir": dir,
        } as CSSProperties
      }
      aria-hidden
    >
      <div className={`esi-chapters__tablet-pivot${isFlipping ? " is-flipping" : ""}`}>
        <div className="esi-chapters__tablet-shell">
          <div className="esi-chapters__tablet-side" aria-hidden />
          <div className="esi-chapters__tablet-edge-highlight" aria-hidden />
          <div className="esi-chapters__tablet-bezel">
            <div className="esi-chapters__tablet-camera" aria-hidden />
            <div className="esi-chapters__tablet-display">
              <div className="esi-chapters__tablet-screen-flip">{children}</div>
              <div className="esi-chapters__tablet-home" aria-hidden />
            </div>
          </div>
          <div className="esi-chapters__tablet-glare" aria-hidden />
        </div>
      </div>
    </div>
  );
}
