/**
 * Three chapter canvases â€” white line art on black, one story per beat.
 * Inherit = branch copies parent CAD files
 * Rejoin  = solo window work merges back into the house
 * Fork    = fork another vault's contents and build on top
 */
import type { CSSProperties } from "react";
import { House } from "@/components/landing/LandingHouseGraphic";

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

/** Stack of CAD file chips under a vault / branch. */
function CadFileStack({
  x,
  y,
  files,
  opacity = 1,
}: {
  x: number;
  y: number;
  files: string[];
  opacity?: number;
}) {
  return (
    <g style={{ opacity }} transform={`translate(${x}, ${y})`}>
      {files.map((name, i) => (
        <g key={name} transform={`translate(0, ${i * 18})`}>
          <rect x={-52} y={-8} width={104} height={16} rx={3} fill="rgba(255,255,255,0.04)" stroke={DIM} strokeWidth="1" />
          <text x={0} y={3} textAnchor="middle" fontSize={7.5} letterSpacing="1.2" fill={MUTED} fontFamily="ui-monospace, monospace">
            {name}
          </text>
        </g>
      ))}
    </g>
  );
}

/** Enlarged window CAD detail for the solo rejoin branch. */
function WindowDetail({ cx, cy, scale = 1 }: { cx: number; cy: number; scale?: number }) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale}) translate(-40, -30)`}>
      <rect x="4" y="4" width="72" height="52" rx="3" fill="rgba(255,255,255,0.06)" stroke={STROKE} strokeWidth="2.2" />
      <line x1="40" y1="4" x2="40" y2="56" stroke={STROKE} strokeWidth="1.6" />
      <line x1="4" y1="30" x2="76" y2="30" stroke={STROKE} strokeWidth="1.6" />
      <rect x="10" y="10" width="24" height="14" fill="rgba(255,255,255,0.12)" stroke={DIM} strokeWidth="1" />
      <rect x="46" y="10" width="24" height="14" fill="rgba(255,255,255,0.12)" stroke={DIM} strokeWidth="1" />
      <rect x="10" y="36" width="24" height="14" fill="rgba(255,255,255,0.12)" stroke={DIM} strokeWidth="1" />
      <rect x="46" y="36" width="24" height="14" fill="rgba(255,255,255,0.12)" stroke={DIM} strokeWidth="1" />
    </g>
  );
}

/** Simple vault folder glyph. */
function VaultIcon({ cx, cy, muted = false }: { cx: number; cy: number; muted?: boolean }) {
  const ink = muted ? DIM : STROKE;
  return (
    <g transform={`translate(${cx}, ${cy})`}>
      <path d="M -28 -6 L -18 -16 L 8 -16 L 12 -10 L 28 -10 L 28 22 L -28 22 Z" fill="rgba(255,255,255,0.05)" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
      <text y="10" textAnchor="middle" fontSize={7} letterSpacing="2" fill={MUTED}>
        VAULT
      </text>
    </g>
  );
}

/** Ch 1 â€” branch from parent â†’ you inherit their CAD files (not a blank page). */
export function InheritDiagram({ drawProgress }: ProgressProps) {
  const p = drawProgress ?? 1;
  const w = 800;
  const h = 380;
  const y = 168;
  const parentX = 150;
  const branchX = 400;
  const yoursX = 650;
  const files = ["house.3dm", "materials.3dm", "intent.json"];

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="esi-chapter-diagram h-full w-full" aria-hidden>
      <text x={80} y={48} fontSize={9} letterSpacing="3.5" fill={MUTED} fontFamily="ui-monospace, monospace">
        BRANCH Â· INHERIT CAD FILES
      </text>

      <line pathLength={1} x1={parentX + 90} y1={y} x2={branchX - 28} y2={y} stroke={STROKE} strokeWidth="1.4" strokeLinecap="round" style={pathReveal(p, 0.06)} />
      <circle cx={branchX} cy={y} r={7} fill="rgba(255,255,255,0.96)" style={{ opacity: reveal(p, 0.18) }} />
      <text x={branchX} y={y - 18} textAnchor="middle" fontSize={8} letterSpacing="2.5" fill={STROKE} style={{ opacity: reveal(p, 0.2) }}>
        BRANCH
      </text>
      <line pathLength={1} x1={branchX + 28} y1={y} x2={yoursX - 90} y2={y} stroke={STROKE} strokeWidth="1.4" strokeLinecap="round" style={pathReveal(p, 0.28)} />
      <g style={{ opacity: reveal(p, 0.36) }}>{spineDots(branchX + 40, yoursX - 100, y)}</g>

      {/* Files copying across the branch */}
      <g style={{ opacity: reveal(p, 0.32) }}>
        <text x={branchX} y={y + 28} textAnchor="middle" fontSize={7} letterSpacing="2" fill={MUTED}>
          COPY FILES â†’
        </text>
      </g>

      <g style={{ opacity: reveal(p, 0.04) }}>
        <House feature="both" cx={parentX} cy={y} scale={1.05} readable />
        <HouseLabel x={parentX} y={y - 78} title="PARENT" sub="TRUNK Â· SOURCE" />
        <CadFileStack x={parentX} y={y + 78} files={files} opacity={reveal(p, 0.1)} />
      </g>

      <g style={{ opacity: reveal(p, 0.42) }}>
        <House feature="both" cx={yoursX} cy={y} scale={1.08} readable />
        <HouseLabel x={yoursX} y={y - 78} title="YOUR BRANCH" sub="FILES ALREADY HERE" />
        <CadFileStack x={yoursX} y={y + 78} files={files} opacity={reveal(p, 0.5)} />
      </g>

      <text x={w / 2} y={h - 28} textAnchor="middle" fontSize={8} letterSpacing="2.5" fill={DIM}>
        BRANCH FROM PARENT. YOU INHERIT THEIR CAD FILES â€” NOT A BLANK PAGE.
      </text>
    </svg>
  );
}

/** Ch 2 â€” work a window on your branch, then rejoin it into the main house. */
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
      <text x={80} y={48} fontSize={9} letterSpacing="3.5" fill={MUTED} fontFamily="ui-monospace, monospace">
        WINDOW BRANCH Â· REJOIN
      </text>

      <line pathLength={1} x1={parentX + 88} y1={parentY} x2={nodeX} y2={parentY} stroke={STROKE} strokeWidth="1.2" style={pathReveal(p, 0)} />
      <circle cx={nodeX} cy={parentY} r={6.5} fill="rgba(255,255,255,0.96)" style={{ opacity: reveal(p, 0.1) }} />

      <path pathLength={1} d={vh(nodeX, parentY, soloY, soloX - 70)} stroke={DIM} strokeWidth="1.1" strokeDasharray="5 5" style={pathReveal(p, 0.14)} />

      <text x={(nodeX + soloX) / 2} y={soloY - 48} textAnchor="middle" fontSize={9} letterSpacing="3" fill={MUTED} style={{ opacity: reveal(p, 0.28) }}>
        WORKING ON WINDOW
      </text>

      <path pathLength={1} d={vh(soloX + 70, soloY, rejoinY, rejoinX - 88)} stroke={STROKE} strokeWidth="1.3" style={pathReveal(p, 0.52)} />
      <g style={{ opacity: reveal(p, 0.58) }}>{spineDots(420, rejoinX - 100, rejoinY)}</g>

      <text x={(soloX + rejoinX) / 2} y={rejoinY + 28} textAnchor="middle" fontSize={9} letterSpacing="3" fill={STROKE} style={{ opacity: reveal(p, 0.62) }}>
        WINDOW â†’ HOUSE
      </text>

      <g style={{ opacity: reveal(p, 0.06) }}>
        {/* Door only = house before the window lands */}
        <House feature="door" cx={parentX} cy={parentY} scale={1.05} readable />
        <HouseLabel x={parentX} y={parentY + 58} title="MAIN HOUSE" sub="TRUNK Â· NO WINDOW YET" />
      </g>

      <g style={{ opacity: reveal(p, 0.3) }}>
        <WindowDetail cx={soloX} cy={soloY} scale={1.35} />
        <HouseLabel x={soloX} y={soloY + 58} title="MY BRANCH" sub="WINDOW CAD Â· SOLO" />
      </g>

      <g style={{ opacity: reveal(p, 0.68) }}>
        <House feature="both" cx={rejoinX} cy={rejoinY} scale={1.1} readable />
        <HouseLabel x={rejoinX} y={rejoinY + 58} title="REJOINED" sub="WINDOW MERGED IN" />
      </g>
    </svg>
  );
}

/** Ch 3 â€” fork another person's vault + contents, then build on top. */
export function ForkDiagram({ drawProgress }: ProgressProps) {
  const p = drawProgress ?? 1;
  const w = 800;
  const h = 380;
  const theirX = 150;
  const theirY = 155;
  const forkX = 400;
  const forkY = 155;
  const yoursX = 650;
  const yoursY = 155;
  const theirFiles = ["house.3dm", "drawings/", "materials/"];
  const yourFiles = ["house.3dm", "+ extension.3dm"];

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="esi-chapter-diagram h-full w-full" aria-hidden>
      <text x={80} y={40} fontSize={9} letterSpacing="3.5" fill={MUTED} fontFamily="ui-monospace, monospace">
        FORK THEIR VAULT
      </text>

      <line pathLength={1} x1={theirX + 88} y1={theirY} x2={forkX - 24} y2={forkY} stroke={STROKE} strokeWidth="1.3" style={pathReveal(p, 0.08)} />
      <circle cx={forkX} cy={forkY} r={7} fill="rgba(255,255,255,0.96)" style={{ opacity: reveal(p, 0.18) }} />
      <line pathLength={1} x1={forkX + 24} y1={forkY} x2={yoursX - 88} y2={yoursY} stroke={STROKE} strokeWidth="1.3" style={pathReveal(p, 0.32)} />
      <g style={{ opacity: reveal(p, 0.42) }}>{spineDots(forkX + 40, yoursX - 100, yoursY)}</g>

      <text x={forkX} y={forkY - 28} textAnchor="middle" fontSize={8} letterSpacing="3" fill={STROKE} style={{ opacity: reveal(p, 0.22) }}>
        FORK
      </text>
      <text x={forkX} y={forkY - 16} textAnchor="middle" fontSize={7} letterSpacing="2.5" fill={MUTED} style={{ opacity: reveal(p, 0.24) }}>
        LICENSE Â· CONTENTS
      </text>

      <g style={{ opacity: reveal(p, 0.06) * 0.95 }}>
        <VaultIcon cx={theirX} cy={theirY - 72} muted />
        <House feature="door" cx={theirX} cy={theirY} scale={0.95} muted />
        <HouseLabel x={theirX} y={theirY + 52} title="THEIR VAULT" sub="PUBLISHED Â· FULL CONTENTS" bright={false} />
        <CadFileStack x={theirX} y={theirY + 78} files={theirFiles} opacity={reveal(p, 0.12)} />
      </g>

      <g style={{ opacity: reveal(p, 0.48) }}>
        <VaultIcon cx={yoursX} cy={yoursY - 72} />
        <House feature="both" cx={yoursX} cy={yoursY} scale={1.05} readable extension />
        <HouseLabel x={yoursX} y={yoursY + 52} title="YOUR VAULT" sub="BUILD ON TOP" />
        <CadFileStack x={yoursX} y={yoursY + 78} files={yourFiles} opacity={reveal(p, 0.55)} />
      </g>

      <rect
        x={w / 2 - 90}
        y={h - 42}
        width={180}
        height={22}
        rx={4}
        fill="rgba(255,87,34,0.12)"
        stroke="rgba(255,87,34,0.45)"
        strokeWidth="1"
        style={{ opacity: reveal(p, 0.72) }}
      />
      <text x={w / 2} y={h - 27} textAnchor="middle" fontSize={7} letterSpacing="2.2" fill="rgba(255,180,140,0.95)" style={{ opacity: reveal(p, 0.75) }}>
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
