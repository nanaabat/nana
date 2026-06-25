"use client";

import type { CSSProperties, ReactNode } from "react";
import { LANDING_CHAPTERS } from "@/lib/copy/chapters";
import {
  ChapterBranchSpine,
  ChapterChronicleBar,
  ChapterHero,
  ChapterVersionRail,
} from "@/components/landing/ChapterBranchPanel";
import { chapterMeta } from "@/lib/landing/chapter-branch-ui";
import { chapterTabletTurn } from "@/lib/landing/chapter-tablet-motion";

type Props = {
  chapterIndex: number;
  beat: number;
  children: ReactNode;
};

/**
 * ESI Time Machine — premium in-iPad UI. Tablet + software spin together.
 */
export function ChapterTimeMachineShell({ chapterIndex, beat, children }: Props) {
  const chapter = LANDING_CHAPTERS[chapterIndex];
  if (!chapter) return null;

  const turn = chapterTabletTurn(beat);
  const meta = chapterMeta(chapter.id);

  return (
    <div
      className="esi-chapters__tm-app esi-chapters__tm-app--in-tablet"
      data-chapter={chapter.id}
      style={
        {
          "--tm-turn": turn,
          "--tm-beat": beat,
          "--tm-accent": meta.accent,
          "--tm-highlight": meta.highlight,
          "--tm-deep": meta.deep,
          "--tm-surface": meta.surface,
        } as CSSProperties
      }
    >
      <div className="esi-chapters__tm-rimlight" aria-hidden />
      <div className="esi-chapters__tm-beam" style={{ left: `${6 + turn * 88}%` }} aria-hidden />
      <div className="esi-chapters__tm-grid" aria-hidden />

      <div className="esi-chapters__tm-hud">
        <span className="esi-chapters__tm-sigil" aria-hidden>
          ◈
        </span>
        <span className="esi-chapters__tm-hud-brand">ESI</span>
        <span className="esi-chapters__tm-hud-name">Time Machine</span>
        <span className="esi-chapters__tm-hud-live">live</span>
      </div>

      <ChapterHero chapterId={chapter.id} beat={beat} />

      <ChapterBranchSpine chapterId={chapter.id} beat={beat} />

      <div className="esi-chapters__tm-canvas">
        <div className="esi-chapters__tm-canvas-vignette" aria-hidden />
        {children}
      </div>

      <ChapterVersionRail chapterId={chapter.id} beat={beat} />

      <ChapterChronicleBar chapterId={chapter.id} beat={beat} />
    </div>
  );
}
