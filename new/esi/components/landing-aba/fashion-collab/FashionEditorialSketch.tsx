"use client";

import { FashionEditorialSketchDark as FashionEditorialSketchDarkImpl } from "@/components/landing-aba/fashion-collab/FashionEditorialSketchDark";
import { FashionEditorialSketchLight } from "@/components/landing-aba/fashion-collab/FashionEditorialSketchLight";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";

type Props = {
  className?: string;
};

export function FashionEditorialSketch({ className = "" }: Props) {
  const theme = useEsiTheme();
  if (theme === "dark") {
    return <FashionEditorialSketchDarkImpl className={className} />;
  }
  return <FashionEditorialSketchLight className={className} />;
}

export { FashionEditorialSketchLight, FashionEditorialSketchDarkImpl as FashionEditorialSketchDark };
