import type { CSSProperties } from "react";

/** Side-elevation house for chapter laptop diagrams. Highlights door, window, or both. */
export type HouseFeature = "door" | "window" | "both";

const STROKE = "rgba(255,255,255,0.88)";
const DIM = "rgba(255,255,255,0.32)";
const BASE = "rgba(255,255,255,0.20)";
const GLASS = "rgba(255,255,255,0.18)";

const WALLS = "M 34 98 L 34 54 L 166 54 L 166 98 Z";
const ROOF = "M 28 54 L 100 24 L 172 54 Z";
const DOOR = { x: 50, y: 70, w: 30, h: 28 };
const WINDOW = { x: 112, y: 60, w: 38, h: 26 };

export function House({
  feature,
  cx,
  cy,
  scale = 1,
  muted = false,
  readable = false,
  extension = false,
}: {
  feature: HouseFeature;
  cx: number;
  cy: number;
  scale?: number;
  muted?: boolean;
  readable?: boolean;
  /** Second-story bump for fork / your build */
  extension?: boolean;
}) {
  const showDoor = feature === "door" || feature === "both";
  const showWindow = feature === "window" || feature === "both";
  const base = readable ? "rgba(255,255,255,0.68)" : muted ? DIM : BASE;
  const hi = readable ? "rgba(255,255,255,0.98)" : STROKE;
  const glass = readable ? "rgba(255,255,255,0.22)" : GLASS;
  const bodyW = readable ? 1.85 : 1.4;
  const featW = readable ? 2.8 : 2.4;

  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale}) translate(-100, -60)`}>
      <line x1="22" y1="98" x2="178" y2="98" stroke={muted ? DIM : "rgba(255,255,255,0.45)"} strokeWidth={bodyW} />
      <path d={WALLS} fill="none" stroke={base} strokeWidth={bodyW} strokeLinejoin="round" />
      <path d={ROOF} fill="none" stroke={base} strokeWidth={bodyW} strokeLinejoin="round" />

      {extension ? (
        <g>
          <rect x="118" y="38" width="44" height="16" rx="2" fill={glass} stroke={hi} strokeWidth={1.2} />
          <path d="M 114 54 L 140 38 L 166 54" fill="none" stroke={hi} strokeWidth={1.4} strokeLinejoin="round" />
        </g>
      ) : null}

      {showWindow ? (
        <rect
          x={WINDOW.x}
          y={WINDOW.y}
          width={WINDOW.w}
          height={WINDOW.h}
          rx="2"
          fill={glass}
          stroke={hi}
          strokeWidth={featW}
        />
      ) : null}

      {showDoor ? (
        <g>
          <rect x={DOOR.x} y={DOOR.y} width={DOOR.w} height={DOOR.h} rx="2" fill={glass} stroke={hi} strokeWidth={featW} />
          <circle cx={DOOR.x + DOOR.w - 8} cy={DOOR.y + DOOR.h / 2} r="2" fill={hi} />
        </g>
      ) : null}
    </g>
  );
}

export function HouseSvg({
  feature = "both",
  className,
  readable = false,
  style,
}: {
  feature?: HouseFeature;
  className?: string;
  readable?: boolean;
  style?: CSSProperties;
}) {
  return (
    <svg viewBox="0 0 200 120" className={className} style={style} aria-hidden>
      <House feature={feature} cx={100} cy={72} scale={readable ? 1.22 : 1.15} readable={readable} />
    </svg>
  );
}
