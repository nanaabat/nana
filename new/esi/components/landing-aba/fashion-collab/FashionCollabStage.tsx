"use client";

import { FashionCollabStageDark } from "@/components/landing-aba/fashion-collab/FashionCollabStageDark";
import { FashionCollabStageLight } from "@/components/landing-aba/fashion-collab/FashionCollabStageLight";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";

type Props = {
  progress: number;
};

export function FashionCollabStage({ progress }: Props) {
  const theme = useEsiTheme();
  if (theme === "dark") {
    return <FashionCollabStageDark progress={progress} />;
  }
  return <FashionCollabStageLight progress={progress} />;
}
