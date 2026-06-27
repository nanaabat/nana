"use client";

import type { CSSProperties, ReactNode } from "react";

type Props = {
  enter: number;
  join: number;
  children: ReactNode;
};

/** MacBook Neo–style laptop — slides in from the left with James's bottoms. */
export function FashionCollabLaptop({ enter, join, children }: Props) {
  const style = {
    "--fc-laptop-enter": enter,
    "--fc-devices-join": join,
  } as CSSProperties;

  return (
    <div className="esi-fc-collab-laptop" style={style} aria-hidden>
      <div className="esi-fc-collab-laptop__lid">
        <div className="esi-fc-collab-laptop__bezel">
          <div className="esi-fc-collab-laptop__wallpaper" />
          <div className="esi-fc-collab-laptop__screen">
            <div className="esi-fc-collab-laptop__sketch">{children}</div>
          </div>
        </div>
      </div>
      <div className="esi-fc-collab-laptop__base" />
      <span className="esi-fc-collab-laptop__tag">James · paired bottoms</span>
    </div>
  );
}

