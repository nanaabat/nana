"use client";

import type { CSSProperties } from "react";

type Props = {
  progress: number;
  zoom?: number;
};

/** Bold Neo desktop wallpaper + Chronicle scrub — one time-machine feature. */
export function ChronicleFeatureScreen({ progress, zoom = 0 }: Props) {
  const p = Math.max(0, Math.min(1, progress));
  const z = Math.max(0, Math.min(1, zoom));
  const scrubX = 72 + p * 520;

  return (
    <div
      className={`esi-neo-screen${z > 0.2 ? " is-zoomed" : ""}`}
      style={{ "--neo-screen": p, "--neo-zoom": z } as CSSProperties}
      aria-hidden
    >
      <div className="esi-neo-screen__wallpaper">
        <span className="esi-neo-screen__pill esi-neo-screen__pill--a" />
        <span className="esi-neo-screen__pill esi-neo-screen__pill--b" />
        <span className="esi-neo-screen__pill esi-neo-screen__pill--c" />
      </div>

      <div className="esi-neo-screen__window">
        <div className="esi-neo-screen__window-bar">
          <span />
          <span />
          <span />
          <span className="esi-neo-screen__window-title">chronicle.timeline</span>
        </div>
        <svg className="esi-neo-screen__chronicle" viewBox="0 0 640 280" aria-hidden>
          <text x="32" y="36" className="esi-neo-screen__label">
            CHRONICLE
          </text>
          <text x="32" y="248" className="esi-neo-screen__version">
            v01
          </text>
          <text x="576" y="248" className="esi-neo-screen__version">
            v12
          </text>

          <line x1="48" y1="210" x2="592" y2="210" className="esi-neo-screen__rail" />
          <line x1="48" y1="210" x2={scrubX} y2="210" className="esi-neo-screen__rail-fill" />

          {[96, 176, 256, 336, 416, 496].map((x, i) => {
            const lit = p > (i + 0.35) / 6;
            return (
              <g key={x} opacity={lit ? 1 : 0.28}>
                <line x1={x} y1="148" x2={x} y2="206" className="esi-neo-screen__tick" />
                <rect
                  x={x - 28}
                  y={lit ? 108 : 118}
                  width={56}
                  height={36}
                  rx={6}
                  className={`esi-neo-screen__node${lit ? " is-lit" : ""}`}
                />
                <text x={x} y={lit ? 132 : 140} textAnchor="middle" className="esi-neo-screen__node-label">
                  v0{i + 2}
                </text>
              </g>
            );
          })}

          <circle cx={scrubX} cy={210} r={14 + z * 4} className="esi-neo-screen__scrub" />
          <circle cx={scrubX} cy={210} r={6 + z * 2} className="esi-neo-screen__scrub-core" />
        </svg>
      </div>

      <div className="esi-neo-screen__dock" aria-hidden>
        {["#ff5f57", "#febc2e", "#28c840", "#5ac8fa", "#007aff", "#5856d6", "#ff2d55"].map((c, i) => (
          <span key={i} className="esi-neo-screen__dock-icon" style={{ background: c }} />
        ))}
      </div>
    </div>
  );
}

