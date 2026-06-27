/**
 * Shared CAD viewport primitives for Look closer scenes.
 */

import type { ReactNode } from "react";

export const INK = "rgba(255,255,255,0.88)";
export const DIM = "rgba(255,255,255,0.32)";
export const BASE = "rgba(255,255,255,0.20)";
export const GLASS = "rgba(255,255,255,0.16)";
export const FRAME = "rgba(255,255,255,0.38)";
export const FAINT = "rgba(255,255,255,0.14)";

export const BODY =
  "M 16 98 L 16 80 L 40 68 L 74 58 L 126 58 L 158 70 L 184 80 L 184 98 Z";
/** Angular side profile — reads closer to the landing mockup. */
export const BODY_ANGULAR =
  "M 12 98 L 12 84 L 26 74 L 62 58 L 118 58 L 154 68 L 184 76 L 184 98 Z";
export const CABIN = "M 52 76 L 72 58 L 120 58 L 140 76 Z";
export const CABIN_ANGULAR = "M 48 76 L 66 54 L 118 54 L 142 76 Z";
export const DECK = "M 16 98 L 16 86 L 44 78 L 130 78 L 164 84 L 184 88 L 184 98 Z";
export const DOOR = { x: 70, y: 78, w: 50, h: 18 };

export type CarFeature = "base" | "door" | "window" | "both";
export type Roofline = "base" | "fastback" | "boxy";

const ROOFLINE: Record<Roofline, string> = {
  base: "M 60 68 L 80 52 L 120 52 L 140 68",
  fastback: "M 60 68 L 78 52 L 104 52 L 142 68",
  boxy: "M 58 68 L 64 46 L 134 46 L 142 68",
};

/** Corner-bracket CAD viewport. */
export function CadViewport({
  x,
  y,
  w,
  h,
  file,
  presence,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  file: string;
  presence?: string;
  children?: ReactNode;
}) {
  const bl = 14;
  const corners = [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ] as const;

  return (
    <g>
      {corners.map(([bx, by, dx, dy], i) => (
        <path
          key={i}
          d={`M ${bx} ${by + dy * bl} L ${bx} ${by} L ${bx + dx * bl} ${by}`}
          fill="none"
          stroke={FRAME}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      ))}
      <text
        x={x + 12}
        y={y + 18}
        fontSize="9"
        letterSpacing="1.4"
        fill={INK}
        style={{ fontFamily: "ui-monospace, monospace" }}
      >
        {file}
      </text>
      {presence ? (
        <text
          x={x + w - 12}
          y={y + 18}
          textAnchor="end"
          fontSize="8"
          letterSpacing="1.4"
          fill="rgba(255,255,255,0.55)"
          style={{ fontFamily: "ui-monospace, monospace" }}
        >
          {presence}
        </text>
      ) : null}
      <line
        x1={x + w / 2}
        y1={y + 28}
        x2={x + w / 2}
        y2={y + h - 20}
        stroke={FAINT}
        strokeWidth="1"
        strokeDasharray="2 6"
      />
      <line x1={x + 24} y1={y + h - 16} x2={x + w - 24} y2={y + h - 16} stroke={FRAME} strokeWidth="1" />
      <line x1={x + 24} y1={y + h - 20} x2={x + 24} y2={y + h - 12} stroke={FRAME} strokeWidth="1" />
      <line x1={x + w - 24} y1={y + h - 20} x2={x + w - 24} y2={y + h - 12} stroke={FRAME} strokeWidth="1" />
      {children}
    </g>
  );
}

/** Same car silhouette — only highlighted features change. */
export function FeatureCar({
  cx,
  cy,
  scale = 1,
  feature = "base",
  roof = "base",
  bright = true,
  angular = false,
}: {
  cx: number;
  cy: number;
  scale?: number;
  feature?: CarFeature;
  roof?: Roofline;
  bright?: boolean;
  /** Sharper profile for Explore viewport. */
  angular?: boolean;
}) {
  const showDoor = feature === "door" || feature === "both";
  const showWindow = feature === "window" || feature === "both";
  const ink = bright ? INK : DIM;
  const base = bright ? BASE : "rgba(255,255,255,0.12)";
  const bodyPath = angular ? BODY_ANGULAR : BODY;
  const cabinPath = angular ? CABIN_ANGULAR : CABIN;
  const body = showWindow ? bodyPath : angular ? BODY_ANGULAR : DECK;
  const featW = angular ? 2.5 : 2.2;

  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale}) translate(-100, -60)`}>
      <circle cx="44" cy="98" r="11" fill="none" stroke={ink} strokeWidth="1.4" />
      <circle cx="44" cy="98" r="4" fill="none" stroke={FAINT} strokeWidth="1" />
      <circle cx="156" cy="98" r="11" fill="none" stroke={ink} strokeWidth="1.4" />
      <circle cx="156" cy="98" r="4" fill="none" stroke={FAINT} strokeWidth="1" />
      <path d={body} fill="none" stroke={base} strokeWidth="1.35" strokeLinejoin="round" />
      {!showWindow ? (
        <path d={cabinPath} fill="none" stroke={base} strokeWidth="1.1" strokeLinejoin="round" />
      ) : null}
      {showWindow ? (
        <path d={cabinPath} fill={GLASS} stroke={INK} strokeWidth={featW} strokeLinejoin="round" />
      ) : (
        <path d={`${ROOFLINE[roof]} Z`} fill="none" stroke={base} strokeWidth="1.2" strokeLinejoin="round" />
      )}
      {showDoor ? (
        <rect
          x={DOOR.x}
          y={DOOR.y}
          width={DOOR.w}
          height={DOOR.h}
          rx={angular ? 1 : 2}
          fill={GLASS}
          stroke={INK}
          strokeWidth={featW}
        />
      ) : null}
    </g>
  );
}

/** Top rail — status pill + version timeline (matches product mockup). */
export function CloserSceneShell({
  pill,
  timelineIndex = 3,
  timelineAnimate = false,
  timelineMoving = false,
  timelineScrub = false,
  timelineBranches = false,
  children,
}: {
  pill: string;
  timelineIndex?: number;
  timelineAnimate?: boolean;
  timelineMoving?: boolean;
  timelineScrub?: boolean;
  timelineBranches?: boolean;
  children?: ReactNode;
}) {
  return (
    <>
      <StatusPill x={28} y={16} text={pill} className="esi-cl-toast" />
      <VersionTimeline
        x={28}
        y={54}
        w={544}
        activeIndex={timelineIndex}
        moving={timelineMoving}
        scrub={timelineScrub}
        branches={timelineBranches}
        animate={timelineAnimate}
        className="esi-cl-rail"
      />
      {children}
    </>
  );
}

export function StatusPill({
  x,
  y,
  text,
  className,
}: {
  x: number;
  y: number;
  text: string;
  className?: string;
}) {
  const w = text.length * 6.2 + 28;
  return (
    <g className={className} transform={`translate(${x}, ${y})`}>
      <rect width={w} height={26} rx={13} fill="rgba(255,255,255,0.07)" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
      <circle cx={12} cy={13} r={3.5} fill="rgba(255,255,255,0.95)" className="esi-cl-pulse" />
      <text x={22} y={17} fontSize="9.5" letterSpacing="2" fill="rgba(255,255,255,0.95)" style={{ fontFamily: "ui-monospace, monospace" }}>
        {text}
      </text>
    </g>
  );
}

export function VersionTimeline({
  x,
  y,
  w,
  activeIndex = 11,
  moving = false,
  scrub = false,
  branches = false,
  animate = false,
  className,
}: {
  x: number;
  y: number;
  w: number;
  activeIndex?: number;
  moving?: boolean;
  scrub?: boolean;
  branches?: boolean;
  animate?: boolean;
  className?: string;
}) {
  const n = 12;
  const step = w / (n - 1);
  const extraClass = [
    className,
    animate ? "esi-cl-rail--animate" : "",
    scrub ? "esi-cl-rail--scrub" : "",
    branches ? "esi-cl-rail--branches" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <g className={extraClass} transform={`translate(${x}, ${y})`}>
      <line x1={0} y1={12} x2={w} y2={12} stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
      <line
        className="esi-cl-rail-spine"
        x1={0}
        y1={12}
        x2={w}
        y2={12}
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="1.2"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray={1}
      />
      {Array.from({ length: n }, (_, i) => {
        const isActive = i === activeIndex;
        return (
          <circle
            key={i}
            cx={i * step}
            cy={12}
            r={isActive ? 5 : 2.8}
            fill={isActive ? "rgba(255,255,255,0.96)" : "rgba(255,255,255,0.45)"}
            className={[
              "esi-cl-rail-dot",
              isActive ? "esi-cl-rail-dot--active" : "",
              animate ? `esi-cl-rail-dot--seq esi-cl-rail-dot--seq-${i}` : "",
            ]
              .filter(Boolean)
              .join(" ")}
          />
        );
      })}
      {branches ? (
        <>
          <path
            className="esi-cl-rail-branch"
            d={`M ${5 * step} 12 C ${5.8 * step} 12, ${6 * step} 28, ${7 * step} 28`}
            fill="none"
            stroke="rgba(255,255,255,0.72)"
            strokeWidth="1.1"
            pathLength={1}
            strokeDasharray={1}
          />
          <path
            className="esi-cl-rail-branch esi-cl-rail-branch--alt"
            d={`M ${5 * step} 12 C ${5.8 * step} 12, ${6 * step} -4, ${7 * step} -4`}
            fill="none"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="1"
            strokeDasharray="3 4"
            pathLength={1}
          />
        </>
      ) : null}
      <text x={0} y={32} fontSize="8" letterSpacing="2" fill="rgba(255,255,255,0.42)" style={{ fontFamily: "ui-monospace, monospace" }}>
        v01
      </text>
      <text
        x={w}
        y={32}
        textAnchor="end"
        fontSize="8"
        letterSpacing="2"
        fill="rgba(255,255,255,0.75)"
        style={{ fontFamily: "ui-monospace, monospace" }}
      >
        v12
      </text>
      {moving ? (
        <g className="esi-cl-cursor" transform={`translate(${activeIndex * step - 6}, -2)`}>
          <path
            d="M 0 0 L 14 11 L 8 11 L 11 18 L 7 19 L 5 12 L 0 13 Z"
            fill="rgba(255,255,255,0.95)"
            stroke="rgba(12,14,18,1)"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
        </g>
      ) : null}
      {scrub ? (
        <g className="esi-cl-rail-scrubber">
          <circle cy={12} r={7} fill="rgba(255,255,255,0.96)" className="esi-cl-pulse" />
        </g>
      ) : null}
    </g>
  );
}

export function LiveCursor({
  x,
  y,
  name,
  labelX,
  labelY,
  anchor = "start",
  dim = false,
}: {
  x: number;
  y: number;
  name: string;
  labelX: number;
  labelY: number;
  anchor?: "start" | "end";
  dim?: boolean;
}) {
  const ink = dim ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.95)";
  const bw = name.length * 6.5 + 14;
  const rx = anchor === "end" ? labelX - bw : labelX;
  return (
    <g>
      <path
        d={`M ${x} ${y} l 0 15 l 4 -3 l 3 7 l 2.5 -1.2 l -3 -6.5 l 5.5 0 Z`}
        fill={ink}
        stroke="rgba(10,12,16,0.9)"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <rect x={rx} y={labelY - 10} width={bw} height={15} rx={7} fill="rgba(12,14,18,0.96)" stroke={ink} strokeWidth="1" />
      <text
        x={anchor === "end" ? labelX - bw / 2 : labelX + bw / 2}
        y={labelY + 1}
        textAnchor="middle"
        fontSize="8"
        fontWeight="700"
        letterSpacing="1.4"
        fill={ink}
      >
        {name}
      </text>
    </g>
  );
}
