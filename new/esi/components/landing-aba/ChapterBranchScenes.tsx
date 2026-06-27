/**
 * Three chapter canvases — white line art on black, one story per beat.
 * Inherit · Rejoin · Fork (matches ChapterBranchDiagrams + spine UI).
 */
import {
  ForkDiagram,
  InheritDiagram,
  RejoinDiagram,
} from "@/components/landing-aba/ChapterBranchDiagrams";
import type { ChapterId } from "@/lib/copy/chapters";
import { chapterSceneProgress } from "@/lib/landing/chapter-tablet-motion";

export { chapterSceneProgress, chapterTabletTurn } from "@/lib/landing/chapter-tablet-motion";

type Props = {
  drawProgress?: number;
};

export function InheritBranchScene({ drawProgress }: Props) {
  return <InheritDiagram drawProgress={drawProgress} />;
}

export function RejoinBranchScene({ drawProgress }: Props) {
  return <RejoinDiagram drawProgress={drawProgress} />;
}

export function ForkBranchScene({ drawProgress }: Props) {
  return <ForkDiagram drawProgress={drawProgress} />;
}

export function ChapterBranchScene({
  chapterId,
  drawProgress,
}: {
  chapterId: ChapterId;
  drawProgress?: number;
}) {
  switch (chapterId) {
    case "inherit":
      return <InheritBranchScene drawProgress={drawProgress} />;
    case "rejoin":
      return <RejoinBranchScene drawProgress={drawProgress} />;
    case "fork":
      return <ForkBranchScene drawProgress={drawProgress} />;
  }
}
