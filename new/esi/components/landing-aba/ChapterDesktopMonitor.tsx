"use client";

import { FashionGridDesktop } from "@/components/landing-aba/fashion-collab/FashionGridDesktop";
import type { ReactNode } from "react";

type Props = {
  title: string;
  children: ReactNode;
  className?: string;
};

/** Static desktop monitor — charcoal screen, timeline label (Image 1). */
export function ChapterDesktopMonitor({ title, children, className = "" }: Props) {
  return (
    <div className={["esi-chapters__desktop-monitor", className].filter(Boolean).join(" ")}>
      <FashionGridDesktop gridReveal={1} desktopForm={1} title={title}>
        <div className="esi-chapters__desktop-screen-inner">
          <div className="esi-chapters__desktop-grid" aria-hidden />
          {children}
        </div>
      </FashionGridDesktop>
    </div>
  );
}
