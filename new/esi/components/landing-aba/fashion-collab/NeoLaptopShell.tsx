"use client";

import type { CSSProperties, ReactNode } from "react";

type Props = {
  lidOpen: number;
  cameraYaw: number;
  cameraTilt: number;
  enter: number;
  screenOn: number;
  zoom: number;
  /** Light-mode silver chassis + black screen for game story */
  light?: boolean;
  children: ReactNode;
};

export function NeoLaptopShell({
  lidOpen,
  cameraYaw,
  cameraTilt,
  enter,
  screenOn,
  zoom,
  light = false,
  children,
}: Props) {
  const style = {
    "--neo-lid-open": lidOpen,
    "--neo-yaw": cameraYaw,
    "--neo-tilt": cameraTilt,
    "--neo-enter": enter,
    "--neo-screen": screenOn,
    "--neo-zoom": zoom,
  } as CSSProperties;

  const closed = lidOpen < 0.06 && screenOn < 0.12;
  const facingUser = screenOn > 0.12;

  return (
    <div
      className={[
        "esi-neo-laptop",
        light ? "esi-neo-laptop--light" : "",
        closed ? "is-closed" : "",
        screenOn > 0.1 ? "is-screen-on" : "",
        facingUser ? "is-facing-user" : "",
        zoom > 0.35 ? "is-zooming" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={style}
      aria-hidden
    >
      <div className="esi-neo-laptop__floor-shadow" />
      <div className="esi-neo-laptop__viewport">
        <div className="esi-neo-laptop__rig">
          <div className="esi-neo-laptop__hinge-stack">
            <div className="esi-neo-laptop__lid-wrap">
              <div className="esi-neo-laptop__lid">
                <div className="esi-neo-laptop__lid-back" />
                <div className="esi-neo-laptop__lid-rim" />
                <div className="esi-neo-laptop__lid-screen">
                  <div className="esi-neo-laptop__bezel">
                    <div className="esi-neo-laptop__notch">
                      <span className="esi-neo-laptop__camera" />
                    </div>
                    <div className="esi-neo-laptop__display">
                      <div className="esi-neo-laptop__screen-content">{children}</div>
                    </div>
                  </div>
                  <div className="esi-neo-laptop__glare" />
                </div>
              </div>
            </div>
            <div className="esi-neo-laptop__hinge" aria-hidden>
              <span />
            </div>
          </div>

          <div className="esi-neo-laptop__base">
            <div className="esi-neo-laptop__base-shelf" />
            <div className="esi-neo-laptop__deck">
              <div className="esi-neo-laptop__deck-top">
                <div className="esi-neo-laptop__speaker" />
                <div className="esi-neo-laptop__speaker" />
              </div>
              <svg className="esi-neo-laptop__keys" viewBox="0 0 520 52" aria-hidden>
                {[
                  { count: 14, y: 2, w: 28, offset: 10 },
                  { count: 14, y: 16, w: 28, offset: 10 },
                  { count: 12, y: 30, w: 32, offset: 18 },
                ].flatMap((row, ri) =>
                  Array.from({ length: row.count }, (_, i) => (
                    <rect
                      key={`${ri}-${i}`}
                      x={row.offset + i * (row.w + 4)}
                      y={row.y}
                      width={row.w}
                      height={12}
                      rx={2.5}
                      className="esi-neo-laptop__key"
                    />
                  )),
                )}
              </svg>
              <div className="esi-neo-laptop__trackpad" />
            </div>
            <div className="esi-neo-laptop__foot" />
          </div>
        </div>
      </div>
    </div>
  );
}
