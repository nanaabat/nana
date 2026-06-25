import type { CSSProperties } from "react";

/**
 * Combine — one identical car silhouette; only the highlighted feature changes.
 *
 *   YOU · door  ┐
 *               ├─ node ─ MERGE  ─→  YOU + ALEX  (one shared branch, both features)
 *   ALEX · window┘         └ KEEP ─→  your branch (door)  +  Alex's branch (window)
 */


export type MergeCarFeature = "door" | "window" | "both";

export type MergeCarPalette = "light" | "ink";

const STROKE = "rgba(255,255,255,0.85)";
const DIM = "rgba(255,255,255,0.30)";
const BASE = "rgba(255,255,255,0.20)";
const GLASS = "rgba(255,255,255,0.18)";

const INK_STROKE = "rgba(0,0,0,0.88)";
const INK_DIM = "rgba(0,0,0,0.22)";
const INK_BASE = "rgba(0,0,0,0.28)";
const INK_GLASS = "rgba(0,0,0,0.06)";
const INK_GLASS_HI = "rgba(0,0,0,0.1)";

const CAR_REAR = 84;

/* Identical silhouette everywhere; features are bright overlays. */
const BODY = "M 16 98 L 16 80 L 40 68 L 74 58 L 126 58 L 158 70 L 184 80 L 184 98 Z";
const CABIN = "M 52 76 L 72 58 L 120 58 L 140 76 Z";
const DOOR = { x: 70, y: 78, w: 50, h: 18 };

export function MergeCarSvg({
  feature = "both",
  className,
  readable = false,
  palette = "light",
  style,
}: {
  feature?: MergeCarFeature;
  className?: string;
  /** Brighter body strokes for dark UI panels. */
  readable?: boolean;
  /** Ink strokes for light backgrounds (chapter mockups). */
  palette?: MergeCarPalette;
  style?: CSSProperties;
}) {
  return (
    <svg viewBox="0 0 200 120" className={className} style={style} aria-hidden>
      <Car feature={feature} cx={100} cy={72} scale={readable ? 1.22 : 1.15} readable={readable} palette={palette} />
    </svg>
  );
}

export function Car({
  feature,
  cx,
  cy,
  scale = 1,
  muted = false,
  readable = false,
  palette = "light",
}: {
  feature: MergeCarFeature;
  cx: number;
  cy: number;
  scale?: number;
  muted?: boolean;
  readable?: boolean;
  palette?: MergeCarPalette;
}) {
  const showDoor = feature === "door" || feature === "both";
  const showWindow = feature === "window" || feature === "both";
  const ink = palette === "ink";
  const base = ink
    ? muted
      ? INK_DIM
      : INK_BASE
    : readable
      ? "rgba(255,255,255,0.68)"
      : muted
        ? DIM
        : BASE;
  const wheel = ink
    ? muted
      ? INK_DIM
      : "rgba(0,0,0,0.42)"
    : readable
      ? "rgba(255,255,255,0.82)"
      : muted
        ? DIM
        : "rgba(255,255,255,0.5)";
  const bodyW = readable ? 1.85 : 1.4;
  const hi = ink ? INK_STROKE : readable ? "rgba(255,255,255,0.98)" : STROKE;
  const glass = ink ? (showWindow ? INK_GLASS_HI : INK_GLASS) : readable ? "rgba(255,255,255,0.22)" : GLASS;
  const featW = readable ? 2.8 : 2.4;
  const windowHi = ink ? INK_STROKE : hi;

  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale}) translate(-100, -60)`}>
      <circle cx="44" cy="98" r="11" fill="none" stroke={wheel} strokeWidth={bodyW} />
      {readable ? (
        <circle
          cx="44"
          cy="98"
          r="4"
          fill="none"
          stroke={ink ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.35)"}
          strokeWidth="1"
        />
      ) : null}
      <circle cx="156" cy="98" r="11" fill="none" stroke={wheel} strokeWidth={bodyW} />
      {readable ? (
        <circle
          cx="156"
          cy="98"
          r="4"
          fill="none"
          stroke={ink ? "rgba(0,0,0,0.2)" : "rgba(255,255,255,0.35)"}
          strokeWidth="1"
        />
      ) : null}
      <path d={BODY} fill="none" stroke={base} strokeWidth={bodyW} strokeLinejoin="round" />
      <path d={CABIN} fill="none" stroke={base} strokeWidth={readable ? 1.5 : 1.2} strokeLinejoin="round" />

      {showWindow ? (
        <path d={CABIN} fill={glass} stroke={windowHi} strokeWidth={featW} strokeLinejoin="round" />
      ) : null}
      {showDoor ? (
        <g>
          <rect x={DOOR.x} y={DOOR.y} width={DOOR.w} height={DOOR.h} rx="2" fill={glass} stroke={hi} strokeWidth={featW} />
          <circle cx={DOOR.x + DOOR.w - 9} cy={DOOR.y + DOOR.h / 2} r="2.2" fill={hi} />
        </g>
      ) : null}
    </g>
  );
}

/** Horizontal then vertical, rounded corner. */
function hv(x0: number, y: number, xc: number, yEnd: number, r = 10) {
  const d = yEnd > y ? 1 : -1;
  return `M ${x0} ${y} L ${xc - r} ${y} Q ${xc} ${y} ${xc} ${y + d * r} L ${xc} ${yEnd}`;
}

/** Vertical then horizontal, rounded corner. */
function vh(x: number, y0: number, yc: number, xEnd: number, r = 10) {
  const d = yc > y0 ? 1 : -1;
  return `M ${x} ${y0} L ${x} ${yc - d * r} Q ${x} ${yc} ${x + r} ${yc} L ${xEnd} ${yc}`;
}

function dots(x0: number, x1: number, y: number, dim = false) {
  const ink = dim ? DIM : STROKE;
  return [0.5, 0.82, 1].map((t, i) => (
    <circle key={t} cx={x0 + (x1 - x0) * t} cy={y} r={i === 2 ? 4 : 3.2} fill={i === 2 && !dim ? "rgba(255,255,255,0.96)" : ink} />
  ));
}

type DiagramProps = {
  variant?: "highlights" | "closer";
  /** 0..1 scroll-driven path reveal (chapter 03). */
  drawProgress?: number;
};

export function MergeCombineDiagram({ variant = "highlights", drawProgress }: DiagramProps) {
  const p = drawProgress ?? 1;
  const pathStyle = (delay: number): CSSProperties | undefined =>
    drawProgress === undefined
      ? undefined
      : {
          strokeDasharray: 1,
          strokeDashoffset: Math.max(0, 1 - Math.min(1, (p - delay) / Math.max(0.12, 1 - delay))),
        };
  const reveal = (delay: number) =>
    drawProgress === undefined ? 1 : Math.min(1, Math.max(0, (p - delay) / Math.max(0.1, 1 - delay)));
  const wide = variant === "highlights";
  const w = wide ? 800 : 600;
  const h = wide ? 380 : 340;
  const kx = w / 800;
  const ky = h / 380;
  const k = Math.min(kx, ky);
  const X = (v: number) => v * kx;
  const Y = (v: number) => v * ky;

  // Inputs (left)
  const inX = X(130);
  const youY = Y(112);
  const alexY = Y(272);
  const inScale = 1.12 * k;
  const inRear = inX + CAR_REAR * inScale;

  // Junction node
  const nodeX = X(318);
  const nodeY = Y(192);

  // Merge outcome (top-right hero)
  const mergeY = Y(104);
  const mergeX = X(656);
  const mergeScale = 1.26 * k;
  const mergeLead = mergeX - CAR_REAR * mergeScale;

  // Branch outcomes (lower-right)
  const brYouY = Y(258);
  const brAlexY = Y(322);
  const brX = X(606);
  const brScale = 0.64 * k;
  const brLead = brX - CAR_REAR * brScale;
  const brRight = brX + CAR_REAR * brScale;

  const laneDotStart = X(384);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-full w-full" aria-hidden>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* inputs → node */}
        <path pathLength={1} d={hv(inRear, youY, nodeX, nodeY)} stroke={STROKE} strokeWidth="1.1" style={pathStyle(0)} />
        <path
          pathLength={1}
          d={hv(inRear, alexY, nodeX, nodeY)}
          stroke={DIM}
          strokeWidth="1.1"
          strokeDasharray="4 4"
          style={pathStyle(0.06)}
        />
        <circle
          cx={nodeX}
          cy={nodeY}
          r={6.5}
          fill="rgba(255,255,255,0.96)"
          stroke={STROKE}
          strokeWidth="1"
          style={{ opacity: reveal(0.14) }}
        />

        {/* MERGE → up to combined car */}
        <path pathLength={1} d={vh(nodeX, nodeY, mergeY, mergeLead)} stroke={STROKE} strokeWidth="1.3" style={pathStyle(0.22)} />
        <g style={{ opacity: reveal(0.34) }}>{dots(laneDotStart, mergeLead, mergeY)}</g>

        {/* KEEP BOTH → trunk down, your branch taps off, Alex's continues */}
        <path pathLength={1} d={vh(nodeX, nodeY, brYouY, brLead)} stroke={STROKE} strokeWidth="1.1" style={pathStyle(0.38)} />
        <g style={{ opacity: reveal(0.48) }}>{dots(laneDotStart, brLead, brYouY)}</g>
        <circle cx={nodeX} cy={brYouY} r={4} fill="rgba(255,255,255,0.96)" style={{ opacity: reveal(0.52) }} />
        <path
          pathLength={1}
          d={vh(nodeX, brYouY, brAlexY, brLead)}
          stroke={DIM}
          strokeWidth="1.1"
          strokeDasharray="4 4"
          style={pathStyle(0.58)}
        />
        <g style={{ opacity: reveal(0.66) }}>{dots(laneDotStart, brLead, brAlexY, true)}</g>
      </g>

      {/* cars — same silhouette throughout */}
      <g style={{ opacity: reveal(0.08) }}>
        <Car feature="door" cx={inX} cy={youY} scale={inScale} />
      </g>
      <g style={{ opacity: reveal(0.12) }}>
        <Car feature="window" cx={inX} cy={alexY} scale={inScale} muted />
      </g>
      <g style={{ opacity: reveal(0.42) }}>
        <Car feature="both" cx={mergeX} cy={mergeY} scale={mergeScale} />
      </g>
      <g style={{ opacity: reveal(0.56) }}>
        <Car feature="door" cx={brX} cy={brYouY} scale={brScale} />
      </g>
      <g style={{ opacity: reveal(0.68) }}>
        <Car feature="window" cx={brX} cy={brAlexY} scale={brScale} muted />
      </g>

      {/* input labels */}
      <text x={inX - 60 * inScale} y={youY + 4} textAnchor="end" fontSize={12 * k} letterSpacing="3" fill="rgba(255,255,255,0.9)">
        YOU
      </text>
      <text x={inX - 60 * inScale} y={alexY + 4} textAnchor="end" fontSize={12 * k} letterSpacing="3" fill="rgba(255,255,255,0.45)">
        ALEX
      </text>

      {/* merge path + hero label */}
      <text x={(laneDotStart + mergeLead) / 2} y={mergeY - 16 * ky} textAnchor="middle" fontSize={9 * k} letterSpacing="3.5" fill="rgba(255,255,255,0.62)">
        MERGE
      </text>
      <text x={mergeX} y={mergeY - 56 * k} textAnchor="middle" fontSize={11 * k} letterSpacing="2.4" fill="rgba(255,255,255,0.95)">
        YOU + ALEX
      </text>
      <text x={mergeX} y={mergeY - 44 * k} textAnchor="middle" fontSize={7.5 * k} letterSpacing="3" fill="rgba(255,255,255,0.5)">
        ONE SHARED BRANCH
      </text>

      {/* keep-both label */}
      <text x={nodeX + 16} y={(nodeY + brYouY) / 2 + 4} fontSize={9 * k} letterSpacing="3" fill="rgba(255,255,255,0.45)">
        DON&apos;T MERGE
      </text>

      {/* branch outcome labels (right of each small car) */}
      <text x={brRight + 10} y={brYouY - 2} textAnchor="start" fontSize={9.5 * k} letterSpacing="2.2" fill="rgba(255,255,255,0.82)">
        YOUR BRANCH
      </text>
      <text x={brRight + 10} y={brYouY + 11 * k} textAnchor="start" fontSize={7.5 * k} letterSpacing="2.6" fill="rgba(255,255,255,0.45)">
        DOOR ONLY
      </text>
      <text x={brRight + 10} y={brAlexY - 2} textAnchor="start" fontSize={9.5 * k} letterSpacing="2.2" fill="rgba(255,255,255,0.5)">
        ALEX&apos;S BRANCH
      </text>
      <text x={brRight + 10} y={brAlexY + 11 * k} textAnchor="start" fontSize={7.5 * k} letterSpacing="2.6" fill="rgba(255,255,255,0.34)">
        WINDOW ONLY
      </text>
    </svg>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
 * Branch — explore two of YOUR OWN directions in parallel, shown as CAD files.
 * ──────────────────────────────────────────────────────────────────────── */

type Roofline = "base" | "fastback" | "boxy";

const ROOFLINE: Record<Roofline, string> = {
  base: "M 60 68 L 80 52 L 120 52 L 140 68",
  fastback: "M 60 68 L 78 52 L 104 52 L 142 68",
  boxy: "M 58 68 L 64 46 L 134 46 L 142 68",
};

/** A CAD-viewport preview of the car: corner brackets, ground + dimension line, filename tag. */
function CadCar({
  roof,
  file,
  cx,
  cy,
  scale = 1,
  bright = true,
}: {
  roof: Roofline;
  file: string;
  cx: number;
  cy: number;
  scale?: number;
  bright?: boolean;
}) {
  const ink = bright ? "rgba(255,255,255,0.88)" : "rgba(255,255,255,0.55)";
  const frame = bright ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.24)";
  const faint = "rgba(255,255,255,0.16)";
  const glass = "rgba(255,255,255,0.12)";
  const roofPath = ROOFLINE[roof];

  // Corner brackets for the viewport box x6..194 · y26..120
  const corners = [
    { x: 8, y: 28, dx: 1, dy: 1 },
    { x: 192, y: 28, dx: -1, dy: 1 },
    { x: 8, y: 118, dx: 1, dy: -1 },
    { x: 192, y: 118, dx: -1, dy: -1 },
  ];

  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale}) translate(-100, -72)`}>
      {/* viewport corner brackets */}
      {corners.map((c, i) => (
        <path
          key={i}
          d={`M ${c.x} ${c.y + c.dy * 14} L ${c.x} ${c.y} L ${c.x + c.dx * 14} ${c.y}`}
          fill="none"
          stroke={frame}
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      ))}

      {/* CAD centerline */}
      <line x1="100" y1="30" x2="100" y2="116" stroke={faint} strokeWidth="1" strokeDasharray="2 5" />

      {/* car wireframe */}
      <circle cx="48" cy="96" r="11" fill="none" stroke={ink} strokeWidth="1.5" />
      <circle cx="48" cy="96" r="4" fill="none" stroke={faint} strokeWidth="1" />
      <circle cx="152" cy="96" r="11" fill="none" stroke={ink} strokeWidth="1.5" />
      <circle cx="152" cy="96" r="4" fill="none" stroke={faint} strokeWidth="1" />
      <path
        d="M 18 96 L 18 80 Q 30 70 58 68 L 142 68 Q 170 70 182 80 L 182 96 Z"
        fill="none"
        stroke={ink}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d={`${roofPath} Z`} fill={glass} stroke={ink} strokeWidth="1.5" strokeLinejoin="round" />

      {/* ground + dimension line */}
      <line x1="20" y1="108" x2="180" y2="108" stroke={frame} strokeWidth="1" />
      <line x1="20" y1="104" x2="20" y2="112" stroke={frame} strokeWidth="1" />
      <line x1="180" y1="104" x2="180" y2="112" stroke={frame} strokeWidth="1" />

      {/* filename tag */}
      <text x="14" y="22" fontSize="8.5" letterSpacing="1.5" fill={ink} style={{ fontFamily: "ui-monospace, monospace" }}>
        {file}
      </text>
    </g>
  );
}

export function BranchExploreDiagram({ variant = "highlights" }: DiagramProps) {
  const wide = variant === "highlights";
  const w = wide ? 800 : 600;
  const h = wide ? 380 : 340;
  const kx = w / 800;
  const ky = h / 380;
  const k = Math.min(kx, ky);
  const X = (v: number) => v * kx;
  const Y = (v: number) => v * ky;

  const baseX = X(140);
  const baseY = Y(190);
  const baseScale = 0.6 * k;
  const baseRight = baseX + 82 * baseScale;

  const nodeX = X(310);

  const aY = Y(108);
  const bY = Y(272);
  const ideaX = X(632);
  const ideaScale = 0.66 * k;
  const ideaLead = ideaX - 84 * ideaScale;

  const laneDotStart = X(372);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-full w-full" aria-hidden>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* base → node */}
        <line x1={baseRight} y1={baseY} x2={nodeX} y2={baseY} stroke={STROKE} strokeWidth="1.2" />
        <circle cx={nodeX} cy={baseY} r={6.5} fill="rgba(255,255,255,0.96)" stroke={STROKE} strokeWidth="1" />

        {/* up → idea A */}
        <path d={vh(nodeX, baseY, aY, ideaLead)} stroke={STROKE} strokeWidth="1.2" />
        {dots(laneDotStart, ideaLead, aY)}

        {/* down → idea B */}
        <path d={vh(nodeX, baseY, bY, ideaLead)} stroke={STROKE} strokeWidth="1.2" />
        {dots(laneDotStart, ideaLead, bY)}
      </g>

      <CadCar roof="base" file="design.cad" cx={baseX} cy={baseY} scale={baseScale} />
      <CadCar roof="fastback" file="ideaA.cad" cx={ideaX} cy={aY} scale={ideaScale} />
      <CadCar roof="boxy" file="ideaB.cad" cx={ideaX} cy={bY} scale={ideaScale} />

      <text x={baseX} y={baseY + 86 * baseScale} textAnchor="middle" fontSize={9.5 * k} letterSpacing="2.4" fill="rgba(255,255,255,0.75)">
        YOUR DESIGN
      </text>
      <text x={nodeX + 16} y={baseY - 12 * ky} fontSize={9 * k} letterSpacing="3" fill="rgba(255,255,255,0.5)">
        BRANCH
      </text>

      <text x={ideaX} y={aY - 80 * ideaScale} textAnchor="middle" fontSize={10.5 * k} letterSpacing="2.4" fill="rgba(255,255,255,0.92)">
        IDEA A
      </text>
      <text x={ideaX} y={aY - 68 * ideaScale} textAnchor="middle" fontSize={7.5 * k} letterSpacing="3" fill="rgba(255,255,255,0.5)">
        FASTBACK ROOF
      </text>
      <text x={ideaX} y={bY + 92 * ideaScale} textAnchor="middle" fontSize={10.5 * k} letterSpacing="2.4" fill="rgba(255,255,255,0.92)">
        IDEA B
      </text>
      <text x={ideaX} y={bY + 104 * ideaScale} textAnchor="middle" fontSize={7.5 * k} letterSpacing="3" fill="rgba(255,255,255,0.5)">
        BOXY ROOF
      </text>
    </svg>
  );
}

