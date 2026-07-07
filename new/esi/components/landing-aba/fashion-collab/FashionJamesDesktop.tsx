"use client";

import type { CSSProperties, ReactNode } from "react";

type Props = {
  enter: number;
  join: number;
  hold: number;
  title?: string;
  children: ReactNode;
};

/** James's desktop monitor — slides in from the left; bottoms sketch lives here. */
export function FashionJamesDesktop({ enter, join, hold, title = "james.sketch", children }: Props) {
  const style = {
    "--fc-james-enter": enter,
    "--fc-devices-join": join,
    "--fc-bottoms-hold": hold,
  } as CSSProperties;

  return (
    <div className="esi-fc-james-desktop" style={style} aria-hidden>
      <div className="esi-fc-james-desktop__monitor">
        <div className="esi-fc-james-desktop__bezel">
          <div className="esi-fc-james-desktop__toolbar">
            <span className="esi-fc-traffic esi-fc-traffic--close" />
            <span className="esi-fc-traffic esi-fc-traffic--min" />
            <span className="esi-fc-traffic esi-fc-traffic--max" />
            <span className="esi-fc-james-desktop__title">{title}</span>
          </div>
          <div className="esi-fc-james-desktop__screen">
            <div className="esi-fc-james-desktop__sketch">{children}</div>
          </div>
        </div>
        <div className="esi-fc-james-desktop__stand" />
        <div className="esi-fc-james-desktop__base" />
      </div>
    </div>
  );
}

