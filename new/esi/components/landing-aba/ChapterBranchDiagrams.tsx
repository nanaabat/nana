import type { CSSProperties } from "react";
import { House, type HouseFeature } from "@/components/landing-aba/LandingHouseGraphic";

const STROKE = "rgba(255,255,255,0.88)";
const DIM = "rgba(255,255,255,0.32)";
const MUTED = "rgba(255,255,255,0.48)";

type ProgressProps = {
  drawProgress?: number;
};

function pathReveal(p: number, delay: number): CSSProperties | undefined {
  const t = Math.min(1, Math.max(0, (p - delay) / Math.max(0.12, 1 - delay)));
  return { strokeDasharray: 1, strokeDashoffset: 1 - t };
}

function reveal(p: number | undefined, delay: number) {
  if (p === undefined) return 1;
  return Math.min(1, Math.max(0, (p - delay) / Math.max(0.1, 1 - delay)));
}

function vh(x: number, y0: number, yc: number, xEnd: number, r = 10) {
  const d = yc > y0 ? 1 : -1;
  return `M ${x} ${y0} L ${x} ${yc - d * r} Q ${x} ${yc} ${x + r} ${yc} L ${xEnd} ${yc}`;
}

function spineDots(x0: number, x1: number, y: number, dim = false) {
  const ink = dim ? DIM : STROKE;
  return [0.35, 0.68, 1].map((t, i) => (
    <circle key={t} cx={x0 + (x1 - x0) * t} cy={y} r={i === 2 ? 4 : 3} fill={i === 2 && !dim ? "rgba(255,255,255,0.96)" : ink} />
  ));
}

function HouseLabel({
  x,
  y,
  title,
  sub,
  bright = true,
}: {
  x: number;
  y: number;
  title: string;
  sub: string;
  bright?: boolean;
}) {
  return (
    <g>
      <text x={x} y={y} textAnchor="middle" fontSize={11} letterSpacing="2.4" fill={bright ? STROKE : MUTED}>
        {title}
      </text>
      <text x={x} y={y + 13} textAnchor="middle" fontSize={7.5} letterSpacing="3" fill={DIM}>
        {sub}
      </text>
    </g>
  );
}

/** Ch 1 — parent → child → grandchild (generational inheritance). */
export function InheritDiagram({ drawProgress }: ProgressProps) {
  const p = drawProgress ?? 1;
  const w = 800;
  const h = 380;
  const y = 200;
  const parentX = 130;
  const childX = 400;
  const grandX = 670;
  const scale = 1.1;
  const features: HouseFeature[] = ["door", "both", "both"];

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="esi-chapter-diagram h-full w-full" aria-hidden>
      <text x={80} y={56} fontSize={9} letterSpacing="3.5" fill={MUTED} fontFamily="ui-monospace, monospace">
        INHERIT · PARENT LINE
      </text>

      <line x1={parentX + 90} y1={y} x2={childX - 90} y2={y} stroke={DIM} strokeWidth="1.1" />
      <line pathLength={1} x1={parentX + 90} y1={y} x2={childX - 90} y2={y} stroke={STROKE} strokeWidth="1.4" strokeLinecap="round" style={pathReveal(p, 0.08)} />
      <g style={{ opacity: reveal(p, 0.2) }}>{spineDots(parentX + 120, childX - 120, y)}</g>

      <line x1={childX + 90} y1={y} x2={grandX - 90} y2={y} stroke={DIM} strokeWidth="1.1" />
      <line pathLength={1} x1={childX + 90} y1={y} x2={grandX - 90} y2={y} stroke={STROKE} strokeWidth="1.4" strokeLinecap="round" style={pathReveal(p, 0.38)} />
      <g style={{ opacity: reveal(p, 0.5) }}>{spineDots(childX + 120, grandX - 120, y)}</g>

      {[
        { x: parentX, label: "PARENT", sub: "v01 · TRUNK", feat: features[0]!, delay: 0 },
        { x: childX, label: "CHILD", sub: "v02 · INHERITS", feat: features[1]!, delay: 0.22 },
        { x: grandX, label: "GRANDCHILD", sub: "v03 · EXTENDS", feat: features[2]!, delay: 0.48 },
      ].map(({ x, label, sub, feat, delay }) => (
        <g key={label} style={{ opacity: reveal(p, delay) }}>
          <House feature={feat} cx={x} cy={y} scale={scale} readable />
          <HouseLabel x={x} y={y - 88} title={label} sub={sub} />
        </g>
      ))}

      <text x={w / 2} y={h - 36} textAnchor="middle" fontSize={8} letterSpacing="3" fill={DIM}>
        EACH GENERATION INHERITS THE PARENT. NOTHING STARTS FROM ZERO.
      </text>
    </svg>
  );
}

/** Ch 2 — peel from parent, solo work, rejoin trunk. */
export function RejoinDiagram({ drawProgress }: ProgressProps) {
  const p = drawProgress ?? 1;
  const w = 800;
  const h = 380;
  const parentX = 140;
  const parentY = 268;
  const soloX = 400;
  const soloY = 108;
  const rejoinX = 660;
  const rejoinY = 268;
  const nodeX = 318;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="esi-chapter-diagram h-full w-full" aria-hidden>
      <text x={80} y={56} fontSize={9} letterSpacing="3.5" fill={MUTED} fontFamily="ui-monospace, monospace">
        PEEL · SOLO · REJOIN
      </text>

      <line pathLength={1} x1={parentX + 88} y1={parentY} x2={nodeX} y2={parentY} stroke={STROKE} strokeWidth="1.2" style={pathReveal(p, 0)} />
      <circle cx={nodeX} cy={parentY} r={6.5} fill="rgba(255,255,255,0.96)" style={{ opacity: reveal(p, 0.1) }} />

      <path pathLength={1} d={vh(nodeX, parentY, soloY, soloX - 88)} stroke={DIM} strokeWidth="1.1" strokeDasharray="5 5" style={pathReveal(p, 0.14)} />

      <text x={(nodeX + soloX) / 2} y={soloY - 22} textAnchor="middle" fontSize={9} letterSpacing="3" fill={MUTED} style={{ opacity: reveal(p, 0.28) }}>
        NO LIVE TIE
      </text>

      <path pathLength={1} d={vh(soloX + 88, soloY, rejoinY, rejoinX - 88)} stroke={STROKE} strokeWidth="1.3" style={pathReveal(p, 0.52)} />
      <g style={{ opacity: reveal(p, 0.58) }}>{spineDots(420, rejoinX - 100, rejoinY)}</g>

      <text x={(soloX + rejoinX) / 2} y={rejoinY + 28} textAnchor="middle" fontSize={9} letterSpacing="3" fill={STROKE} style={{ opacity: reveal(p, 0.62) }}>
        REJOIN PARENT
      </text>

      <g style={{ opacity: reveal(p, 0.06) }}>
        <House feature="door" cx={parentX} cy={parentY} scale={1.05} readable />
        <HouseLabel x={parentX} y={parentY + 58} title="PARENT" sub="ON THE TRUNK" />
      </g>

      <g style={{ opacity: reveal(p, 0.3) }}>
        <House feature="window" cx={soloX} cy={soloY} scale={1.12} readable />
        <HouseLabel x={soloX} y={soloY - 88} title="SOLO BRANCH" sub="ROOF · YOURS ALONE" />
      </g>

      <g style={{ opacity: reveal(p, 0.68) }}>
        <House feature="both" cx={rejoinX} cy={rejoinY} scale={1.1} readable />
        <HouseLabel x={rejoinX} y={rejoinY + 58} title="REUNITED" sub="BACK ON PARENT" />
      </g>
    </svg>
  );
}

/** Ch 3 — licensed fork from another studio's design. */
export function ForkDiagram({ drawProgress }: ProgressProps) {
  const p = drawProgress ?? 1;
  const w = 800;
  const h = 380;
  const theirX = 150;
  const theirY = 200;
  const forkX = 400;
  const forkY = 200;
  const yoursX = 650;
  const yoursY = 200;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="esi-chapter-diagram h-full w-full" aria-hidden>
      <text x={80} y={56} fontSize={9} letterSpacing="3.5" fill={MUTED} fontFamily="ui-monospace, monospace">
        LICENSED FORK
      </text>

      <line pathLength={1} x1={theirX + 88} y1={theirY} x2={forkX - 24} y2={forkY} stroke={STROKE} strokeWidth="1.3" style={pathReveal(p, 0.08)} />
      <circle cx={forkX} cy={forkY} r={7} fill="rgba(255,255,255,0.96)" style={{ opacity: reveal(p, 0.18) }} />
      <line pathLength={1} x1={forkX + 24} y1={forkY} x2={yoursX - 88} y2={yoursY} stroke={STROKE} strokeWidth="1.3" style={pathReveal(p, 0.32)} />
      <g style={{ opacity: reveal(p, 0.42) }}>{spineDots(forkX + 40, yoursX - 100, yoursY)}</g>

      <text x={forkX} y={forkY - 28} textAnchor="middle" fontSize={8} letterSpacing="3" fill={STROKE} style={{ opacity: reveal(p, 0.22) }}>
        FORK
      </text>
      <text x={forkX} y={forkY - 16} textAnchor="middle" fontSize={7} letterSpacing="2.5" fill={MUTED} style={{ opacity: reveal(p, 0.24) }}>
        LICENSE · CITE
      </text>

      <g style={{ opacity: reveal(p, 0.06) * 0.9 }}>
        <House feature="door" cx={theirX} cy={theirY} scale={1} muted />
        <HouseLabel x={theirX} y={theirY + 58} title="THEIR DESIGN" sub="PUBLISHED ON ESI" bright={false} />
      </g>

      <g style={{ opacity: reveal(p, 0.48) }}>
        <House feature="both" cx={yoursX} cy={yoursY} scale={1.15} readable extension />
        <HouseLabel x={yoursX} y={yoursY - 88} title="YOUR BUILD" sub="PROTECTED · CITED" />
      </g>

      <rect
        x={yoursX - 72}
        y={yoursY + 52}
        width={144}
        height={22}
        rx={4}
        fill="rgba(255,87,34,0.12)"
        stroke="rgba(255,87,34,0.45)"
        strokeWidth="1"
        style={{ opacity: reveal(p, 0.72) }}
      />
      <text x={yoursX} y={yoursY + 67} textAnchor="middle" fontSize={7} letterSpacing="2.2" fill="rgba(255,180,140,0.95)" style={{ opacity: reveal(p, 0.75) }}>
        ATTRIBUTION ON BRANCH
      </text>
    </svg>
  );
}

/** @deprecated Use InheritDiagram */
export const HeirDiagram = InheritDiagram;
export const LineageDiagram = InheritDiagram;
/** @deprecated Use RejoinDiagram */
export const DetourDiagram = RejoinDiagram;
export const ReunionDiagram = RejoinDiagram;
