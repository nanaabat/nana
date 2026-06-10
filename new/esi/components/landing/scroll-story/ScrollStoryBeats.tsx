"use client";

import { useId, type ReactNode } from "react";
import {
  CAD_SKETCH_ORIGIN,
  CAR_BODY_D,
  CAR_BODY_ROOF_D,
  CAR_GLASS_D,
  CAR_GROUND_D,
  CAR_FRONT_WHEEL,
  CAR_REAR_WHEEL,
  CAR_SIDE_WHEEL_RX,
  CAR_SIDE_WHEEL_RY,
  CHRONICLE,
} from "@/lib/landing/car-side-profile";
import { DimensionBridge } from "@/components/landing/scroll-story/DimensionBridge";
import { Model3DBeat } from "@/components/landing/scroll-story/Model3DBeat";

function BeatShell({ layer, children }: { layer: string; children: ReactNode }) {
  return (
    <div className={`esi-ss-beat esi-ss-beat--${layer}`} data-layer={layer}>
      {children}
    </div>
  );
}

export function AwakenBeat() {
  const { cx, cy, r } = CHRONICLE;
  const ticks = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <BeatShell layer="spindle">
      <svg viewBox="0 0 400 400" className="esi-ss-beat-svg esi-ss-beat-svg--spindle" aria-hidden>
        <g transform={`translate(${cx - 98}, ${cy - 100})`}>
          <circle cx={98} cy={100} r={r + 32} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={1} />
          <circle cx={98} cy={100} r={r} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={1.5} />
          {ticks.map((deg) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            const inner = r - 38;
            const outer = r - 4;
            const major = deg % 90 === 0;
            return (
              <line
                key={deg}
                x1={98 + Math.cos(rad) * inner}
                y1={100 + Math.sin(rad) * inner}
                x2={98 + Math.cos(rad) * outer}
                y2={100 + Math.sin(rad) * outer}
                stroke={major ? "rgba(255,255,255,0.75)" : "rgba(255,255,255,0.22)"}
                strokeWidth={major ? 1.4 : 0.9}
              />
            );
          })}
          <line x1={98} y1={100} x2={98} y2={100 - r + 24} stroke="rgba(255,255,255,0.7)" strokeWidth={1.6} strokeLinecap="round" />
          <circle cx={98} cy={100} r={6} fill="#fff" />
          <text x={98} y={100 + r + 28} textAnchor="middle" fontSize={9} letterSpacing={4} fill="rgba(255,255,255,0.55)">
            CHRONICLE
          </text>
        </g>
      </svg>
    </BeatShell>
  );
}

export function OpenBeat() {
  return (
    <BeatShell layer="open">
      <div className="esi-ss-open-stage">
        <div className="esi-ss-open-tile">
          <div className="esi-ss-open-tile-icon" aria-hidden>
            <svg viewBox="0 0 48 64" className="esi-ss-open-cube">
              <path d="M12 50 L12 30 L24 22 L36 30 L36 50 L24 58 Z" fill="none" stroke="currentColor" strokeWidth={1.5} />
              <line x1="24" y1="22" x2="24" y2="58" stroke="currentColor" strokeWidth={1.2} />
              <line x1="12" y1="30" x2="24" y2="38" stroke="currentColor" strokeWidth={1} opacity={0.7} />
              <line x1="36" y1="30" x2="24" y2="38" stroke="currentColor" strokeWidth={1} opacity={0.7} />
            </svg>
          </div>
          <span className="esi-ss-open-tile-label">CAD SOFTWARE</span>
        </div>
        <div className="esi-ss-open-workspace" aria-hidden>
          <div className="esi-ss-open-workspace-grid" />
          <span className="esi-ss-open-workspace-tag">BLANK WORKSPACE</span>
        </div>
        <div className="esi-ss-open-cursor" aria-hidden />
      </div>
    </BeatShell>
  );
}

export function SyncBeat() {
  const thread = `M 280 300 C 400 300, 520 300, 680 300`;
  return (
    <BeatShell layer="sync">
      <svg viewBox="0 0 960 600" className="esi-ss-beat-svg esi-ss-beat-svg--sync" aria-hidden>
        <defs>
          <linearGradient id="esi-ss-sync-beam" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.35)" />
            <stop offset="50%" stopColor="rgba(255,255,255,0.95)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.35)" />
          </linearGradient>
        </defs>
        <g className="esi-ss-sync-node esi-ss-sync-node--esi">
          <circle cx={200} cy={300} r={72} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth={1.2} />
          <circle cx={200} cy={300} r={8} fill="#fff" />
          <text x={200} y={395} textAnchor="middle" fontSize={11} letterSpacing={3} fill="rgba(255,255,255,0.65)">
            CHRONICLE
          </text>
        </g>
        <g className="esi-ss-sync-node esi-ss-sync-node--cad">
          <rect x={680} y={248} width={120} height={104} rx={16} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={1.3} />
          <text x={740} y={310} textAnchor="middle" fontSize={10} letterSpacing={2.5} fill="rgba(255,255,255,0.8)">
            CAD
          </text>
        </g>
        <path className="esi-ss-sync-beam" pathLength={1} d={thread} fill="none" stroke="url(#esi-ss-sync-beam)" strokeWidth={2.5} strokeLinecap="round" />
        <circle className="esi-ss-sync-pulse" r={5} fill="#fff">
          <animateMotion dur="1.8s" repeatCount="indefinite" path={thread} />
        </circle>
        <text className="esi-ss-sync-caption" x={480} y={260} textAnchor="middle" fontSize={12} letterSpacing={4} fill="rgba(255,255,255,0.85)">
          SYNCED
        </text>
      </svg>
    </BeatShell>
  );
}

export function SketchBeat() {
  const uid = useId().replace(/:/g, "");
  const glassId = `esi-sk-glass-${uid}`;
  const ox = CAD_SKETCH_ORIGIN.x;
  const oy = CAD_SKETCH_ORIGIN.y;

  return (
    <BeatShell layer="sketch">
      <div className="esi-ss-sketch-stage">
        <div className="esi-ss-sketch-hud">
          <span className="esi-ss-sketch-hud-step">STEP <span className="esi-ss-sketch-hud-num" /></span>
          <span className="esi-ss-sketch-hud-label" />
        </div>
        <svg viewBox="340 230 520 190" className="esi-ss-sketch-svg" aria-hidden>
          <defs>
            <linearGradient id={glassId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(140,180,255,0.35)" />
              <stop offset="100%" stopColor="rgba(20,30,50,0.5)" />
            </linearGradient>
            <filter id={`esi-sk-glow-${uid}`}>
              <feGaussianBlur stdDeviation="1.5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <g transform={`translate(${ox}, ${oy})`}>
            <path className="esi-ss-sk-seg esi-ss-sk-seg--ground" pathLength={1} d={CAR_GROUND_D} fill="none" stroke="rgba(168,236,200,0.9)" strokeWidth={2.2} strokeLinecap="round" />
            <path className="esi-ss-sk-seg esi-ss-sk-seg--roof" pathLength={1} d={CAR_BODY_ROOF_D} fill="none" stroke="#fff" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" filter={`url(#esi-sk-glow-${uid})`} />
            <path className="esi-ss-sk-seg esi-ss-sk-seg--body" pathLength={1} d={CAR_BODY_D} fill="none" stroke="#fff" strokeWidth={2.4} strokeLinejoin="round" />
            <path className="esi-ss-sk-seg esi-ss-sk-seg--glass" pathLength={1} d={CAR_GLASS_D} fill={`url(#${glassId})`} stroke="rgba(220,235,255,0.85)" strokeWidth={1.8} strokeLinejoin="round" />
            {[CAR_REAR_WHEEL, CAR_FRONT_WHEEL].map((w, i) => (
              <g key={i} className={`esi-ss-sk-wheel esi-ss-sk-wheel--${i}`}>
                <ellipse cx={w.x} cy={w.y} rx={CAR_SIDE_WHEEL_RX} ry={CAR_SIDE_WHEEL_RY} fill="rgba(6,8,14,0.9)" stroke="#fff" strokeWidth={2} />
                <circle cx={w.x} cy={w.y} r={4} fill="#fff" />
              </g>
            ))}
          </g>
        </svg>
        <div className="esi-ss-sketch-legend" aria-hidden>
          <span>2D SIDE PROFILE</span>
        </div>

        <div className="esi-ss-sketch-handoff" aria-hidden>
          <div className="esi-ss-sketch-scan" />
          <div className="esi-ss-sketch-depth-ruler">
            <span className="esi-ss-sketch-depth-tick" />
            <span className="esi-ss-sketch-depth-tick" />
            <span className="esi-ss-sketch-depth-tick" />
          </div>
          <p className="esi-ss-sketch-handoff-copy">EXTRUDE → 3D</p>
        </div>
      </div>
    </BeatShell>
  );
}

export function StackBeat() {
  const versions = ["v01", "v02", "v03", "v04", "v05"];
  return (
    <BeatShell layer="stack">
      <div className="esi-ss-stack-stage">
        <div className="esi-ss-stack-rail">
          {versions.map((v, i) => (
            <div key={v} className="esi-ss-stack-chip" style={{ ["--chip-i" as string]: i }}>
              <span>{v}</span>
            </div>
          ))}
        </div>
        <svg viewBox="340 230 520 190" className="esi-ss-stack-car" aria-hidden>
          <g transform={`translate(${CAD_SKETCH_ORIGIN.x}, ${CAD_SKETCH_ORIGIN.y})`}>
            <path d={CAR_BODY_D} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.9)" strokeWidth={2.2} strokeLinejoin="round" />
            <path d={CAR_GLASS_D} fill="rgba(100,140,200,0.2)" stroke="rgba(255,255,255,0.45)" strokeWidth={1.2} />
            {[CAR_REAR_WHEEL, CAR_FRONT_WHEEL].map((w, i) => (
              <ellipse key={i} cx={w.x} cy={w.y} rx={CAR_SIDE_WHEEL_RX} ry={CAR_SIDE_WHEEL_RY} fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth={1.5} />
            ))}
          </g>
        </svg>
      </div>
    </BeatShell>
  );
}

export function EvolveBeat() {
  return (
    <BeatShell layer="evolve">
      <svg viewBox="0 0 600 400" className="esi-ss-beat-svg esi-ss-beat-svg--evolve" aria-hidden>
        <circle className="esi-ss-evolve-ring" cx={300} cy={200} r={90} fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth={1.5} />
        <circle cx={300} cy={200} r={6} fill="#fff" />
        <text x={300} y={310} textAnchor="middle" fontSize={13} letterSpacing={4} fill="rgba(255,255,255,0.75)">
          SAVED · v08
        </text>
      </svg>
    </BeatShell>
  );
}

export function TogetherBeat() {
  return (
    <BeatShell layer="together">
      <svg viewBox="0 0 800 400" className="esi-ss-beat-svg" aria-hidden>
        <path className="esi-ss-peer-line" pathLength={1} d="M 120 200 C 280 160, 420 140, 620 200" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={1.5} strokeDasharray="6 8" />
        <circle cx={120} cy={200} r={6} fill="#fff" />
        <circle cx={620} cy={200} r={6} fill="#fff" />
        <text x={620} y={240} textAnchor="middle" fontSize={10} letterSpacing={2} fill="rgba(255,255,255,0.55)">
          ALEX · ROOF LINE
        </text>
      </svg>
    </BeatShell>
  );
}

export function ShipBeat() {
  return (
    <BeatShell layer="ship">
      <div className="esi-ss-ship-stage">
        <span className="esi-ss-ship-stamp">v12 · SHIPPED</span>
        <svg viewBox="340 230 520 190" className="esi-ss-ship-car" aria-hidden>
          <g transform={`translate(${CAD_SKETCH_ORIGIN.x}, ${CAD_SKETCH_ORIGIN.y})`}>
            <path d={CAR_BODY_D} fill="rgba(255,255,255,0.08)" stroke="#fff" strokeWidth={2.4} strokeLinejoin="round" />
          </g>
        </svg>
      </div>
    </BeatShell>
  );
}

export function ClientBeat() {
  return (
    <BeatShell layer="client">
      <blockquote className="esi-ss-client-quote">
        <p>Prefer an earlier direction.</p>
        <cite>v06 reads better than the v12 you shipped.</cite>
      </blockquote>
    </BeatShell>
  );
}

export function RewindBeat() {
  return (
    <BeatShell layer="rewind">
      <div className="esi-ss-rewind-stage">
        <svg viewBox="0 0 400 200" className="esi-ss-rewind-arc-svg" aria-hidden>
          <path className="esi-ss-rewind-path" pathLength={1} d="M 320 40 A 120 120 0 0 0 80 40" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={2} strokeDasharray="4 6" />
          <polygon className="esi-ss-rewind-head" points="78,40 92,34 92,46" fill="rgba(255,255,255,0.7)" />
        </svg>
        <span className="esi-ss-rewind-label">SCRUB THE RAIL</span>
      </div>
    </BeatShell>
  );
}

export function ChooseBeat() {
  return (
    <BeatShell layer="choose">
      <div className="esi-ss-choose-fork">
        <button type="button" className="esi-ss-choose-opt esi-ss-choose-opt--a" tabIndex={-1}>
          <span className="esi-ss-choose-ver">v06</span>
          <span className="esi-ss-choose-act">Restart</span>
        </button>
        <span className="esi-ss-choose-or">or</span>
        <button type="button" className="esi-ss-choose-opt esi-ss-choose-opt--b" tabIndex={-1}>
          <span className="esi-ss-choose-ver">v12</span>
          <span className="esi-ss-choose-act">Stay & branch</span>
        </button>
      </div>
    </BeatShell>
  );
}

export function ScrollStoryBeats() {
  return (
    <div className="esi-ss-beats">
      <DimensionBridge />
      <AwakenBeat />
      <OpenBeat />
      <SyncBeat />
      <SketchBeat />
      <BeatShell layer="model3d">
        <Model3DBeat />
      </BeatShell>
      <StackBeat />
      <EvolveBeat />
      <TogetherBeat />
      <ShipBeat />
      <ClientBeat />
      <RewindBeat />
      <ChooseBeat />
    </div>
  );
}
