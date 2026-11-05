"use client";

import { TransparentDoudClip } from "@/components/doud-film/TransparentDoudClip";
import { useEsiTheme } from "@/lib/theme/use-esi-theme";

export function YcDoudTape() {
  const live = useEsiTheme();
  if (live !== "dark") return null;
  return (
    <div className="esi-yc-doud__film">
      <TransparentDoudClip kind="travel" framed />
    </div>
  );
}
