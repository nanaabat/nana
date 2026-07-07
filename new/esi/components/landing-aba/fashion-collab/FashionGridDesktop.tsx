"use client";

import type { ReactNode } from "react";
import type { CSSProperties } from "react";

type Props = {
  gridReveal: number;
  desktopForm: number;
  title?: string;
  children?: ReactNode;
};

/** Grid morphs into a desktop monitor; sketch lives in the screen and docks on scroll. */
export function FashionGridDesktop({ gridReveal, desktopForm, title = "collection.sketch", children }: Props) {
  const style = {
    "--fc-grid-reveal": gridReveal,
    "--fc-desktop-form": desktopForm,
  } as CSSProperties;

  return (
    <div className="esi-fc-grid-desktop" style={style} aria-hidden>
      <div className="esi-fc-grid-desktop__grid" />
      <div className="esi-fc-grid-desktop__monitor">
        <div className="esi-fc-grid-desktop__bezel">
          <div className="esi-fc-grid-desktop__toolbar">
            <span className="esi-fc-traffic esi-fc-traffic--close" />
            <span className="esi-fc-traffic esi-fc-traffic--min" />
            <span className="esi-fc-traffic esi-fc-traffic--max" />
            <span className="esi-fc-grid-desktop__title">{title}</span>
          </div>
          <div className="esi-fc-grid-desktop__screen">{children}</div>
        </div>
        <div className="esi-fc-grid-desktop__stand" />
        <div className="esi-fc-grid-desktop__base" />
      </div>
    </div>
  );
}

