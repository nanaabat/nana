"use client";

import type { CSSProperties, ReactNode } from "react";

type Props = {
  enter: number;
  screenOn: number;
  tiltX: number;
  tiltY: number;
  edge: number;
  scale: number;
  zoom: number;
  children: ReactNode;
};

/**
 * Apple iPad Pro + keyboard — scroll-driven tilt (edge light → face-on).
 */
export function NeoIpadCompareShell({ enter, screenOn, tiltX, tiltY, edge, scale, zoom, children }: Props) {
  const style = {
    "--neo-enter": enter,
    "--neo-screen": screenOn,
    "--neo-tilt-x": tiltX,
    "--neo-tilt-y": tiltY,
    "--neo-edge": edge,
    "--neo-scale": scale,
    "--neo-zoom": zoom,
  } as CSSProperties;

  return (
    <div className="esi-neo-ipad" style={style} aria-hidden>
      <div className="esi-neo-ipad__spotlight" />
      <div className="esi-neo-ipad__floor-line" />
      <div className="esi-neo-ipad__pivot">
        <div className="esi-neo-ipad__unit">
          <div className="esi-neo-ipad__tablet">
            <div className="esi-neo-ipad__edge-glow" />
            <div className="esi-neo-ipad__screen-light" />
            <div className="esi-neo-ipad__bezel">
              <div className="esi-neo-ipad__display">
                <div className="esi-neo-ipad__screen">{children}</div>
              </div>
            </div>
            <div className="esi-neo-ipad__glare" />
          </div>
          <div className="esi-neo-ipad__keyboard">
            <div className="esi-neo-ipad__keyboard-deck" />
            <div className="esi-neo-ipad__keyboard-keys" aria-hidden />
          </div>
        </div>
        <div className="esi-neo-ipad__reflection" />
      </div>
    </div>
  );
}
