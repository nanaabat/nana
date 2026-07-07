"use client";

import { FashionMergedSketchDark as FashionMergedSketchDarkImpl } from "@/components/landing-aba/fashion-collab/FashionMergedSketchDark";
import { FashionMergedSketchLight } from "@/components/landing-aba/fashion-collab/FashionMergedSketchLight";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";
import type { CSSProperties } from "react";

type Props = {
  merge: number;
  fit?: boolean;
  className?: string;
  style?: CSSProperties;
};

export function FashionMergedSketch({ merge, fit = false, className = "", style }: Props) {
  const theme = useEsiTheme();
  if (theme === "dark") {
    return (
      <FashionMergedSketchDarkImpl merge={merge} fit={fit} className={className} style={style} />
    );
  }
  return (
    <FashionMergedSketchLight merge={merge} fit={fit} className={className} style={style} />
  );
}

export { FashionMergedSketchLight, FashionMergedSketchDarkImpl as FashionMergedSketchDark };
