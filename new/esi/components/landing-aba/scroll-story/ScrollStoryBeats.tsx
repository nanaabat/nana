"use client";

import type { ReactNode } from "react";
import {
  CAD_SKETCH_ORIGIN,
  CAR_BODY_D,
  CAR_GLASS_D,
  CAR_FRONT_WHEEL,
  CAR_REAR_WHEEL,
  CAR_SIDE_WHEEL_RX,
  CAR_SIDE_WHEEL_RY,
  SKETCH_VIEWBOX,
} from "@/lib/landing/car-side-profile";
import { TM_HUB_FILL, TM_INK_SOLID, tmInk } from "@/lib/theme/svg-ink";
import { MakeStage } from "@/components/landing-aba/scroll-story/MakeStage";

function BeatShell({ layer, children }: { layer: string; children: ReactNode }) {
  return (
    <div className={`esi-ss-beat esi-ss-beat--${layer}`} data-layer={layer}>
      {children}
    </div>
  );
}

export function ScrollStoryBeats() {
  return (
    <div className="esi-ss-beats">
      <MakeStage />
    </div>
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
        <svg viewBox={`${SKETCH_VIEWBOX.x} ${SKETCH_VIEWBOX.y} ${SKETCH_VIEWBOX.w} ${SKETCH_VIEWBOX.h}`} preserveAspectRatio="xMidYMid meet" className="esi-ss-stack-car" aria-hidden>
          <g transform={`translate(${CAD_SKETCH_ORIGIN.x}, ${CAD_SKETCH_ORIGIN.y})`}>
            <path d={CAR_BODY_D} fill={tmInk(0.06)} stroke={tmInk(0.9)} strokeWidth={2.2} strokeLinejoin="round" />
            <path d={CAR_GLASS_D} fill="rgba(100,140,200,0.2)" stroke={tmInk(0.45)} strokeWidth={1.2} />
            {[CAR_REAR_WHEEL, CAR_FRONT_WHEEL].map((w, i) => (
              <ellipse key={i} cx={w.x} cy={w.y} rx={CAR_SIDE_WHEEL_RX} ry={CAR_SIDE_WHEEL_RY} fill="none" stroke={tmInk(0.7)} strokeWidth={1.5} />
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
        <circle className="esi-ss-evolve-ring" cx={300} cy={200} r={90} fill="none" stroke={tmInk(0.6)} strokeWidth={1.5} />
        <circle cx={300} cy={200} r={6} fill={TM_HUB_FILL} />
        <text x={300} y={310} textAnchor="middle" fontSize={13} letterSpacing={4} fill={tmInk(0.75)}>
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
        <path className="esi-ss-peer-line" pathLength={1} d="M 120 200 C 280 160, 420 140, 620 200" fill="none" stroke={tmInk(0.5)} strokeWidth={1.5} strokeDasharray="6 8" />
        <circle cx={120} cy={200} r={6} fill={TM_HUB_FILL} />
        <circle cx={620} cy={200} r={6} fill={TM_HUB_FILL} />
        <text x={620} y={240} textAnchor="middle" fontSize={10} letterSpacing={2} fill={tmInk(0.55)}>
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
        <svg viewBox={`${SKETCH_VIEWBOX.x} ${SKETCH_VIEWBOX.y} ${SKETCH_VIEWBOX.w} ${SKETCH_VIEWBOX.h}`} preserveAspectRatio="xMidYMid meet" className="esi-ss-ship-car" aria-hidden>
          <g transform={`translate(${CAD_SKETCH_ORIGIN.x}, ${CAD_SKETCH_ORIGIN.y})`}>
            <path d={CAR_BODY_D} fill={tmInk(0.08)} stroke={TM_INK_SOLID} strokeWidth={2.4} strokeLinejoin="round" />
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
          <path className="esi-ss-rewind-path" pathLength={1} d="M 320 40 A 120 120 0 0 0 80 40" fill="none" stroke={tmInk(0.45)} strokeWidth={2} strokeDasharray="4 6" />
          <polygon className="esi-ss-rewind-head" points="78,40 92,34 92,46" fill={tmInk(0.7)} />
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
