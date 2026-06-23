"use client";

import { TIME_MACHINE_BRAND } from "@/lib/copy/time-machine";
import { TIME_MACHINE_GLYPHS, TimeMachineGlyph } from "@/components/time-machine/TimeMachineGlyphs";
import { chronicleArc } from "@/lib/landing/scroll-story-spindle";
import {
  DEG_PER_VERSION,
  SPINDLE_CX,
  SPINDLE_CY,
  SPINDLE_RING,
  spindlePolar,
} from "@/lib/time-machine/spindle";

const STROKE_DIM = "rgba(255,255,255,0.38)";

type Props = {
  activeIdx: number;
  trailEndIdx: number;
  stamp: string;
  isLive: boolean;
  accentArc: number;
  activePhase: number;
  phaseLit: number;
  momentRot: number;
};

/** Hero spindle — scroll-driven extension for the CAD make story. */
export function ScrollStorySpindle({
  activeIdx,
  trailEndIdx,
  stamp,
  isLive,
  accentArc,
  activePhase,
  phaseLit,
  momentRot,
}: Props) {
  const polar = (deg: number, r: number) => spindlePolar(SPINDLE_CX, SPINDLE_CY, deg, r);
  const ticks = Array.from({ length: 72 }, (_, i) => i);
  const idx = Math.max(0, Math.min(11, Math.round(activeIdx)));
  const trail = Math.max(0, Math.min(11, trailEndIdx));

  return (
    <svg viewBox="0 0 600 600" className="esi-ss-spindle-svg" aria-hidden>
      <g className="esi-ss-spindle-echoes">
        <circle cx={SPINDLE_CX - 18} cy={SPINDLE_CY + 22} r={SPINDLE_RING.echoA} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={0.6} strokeDasharray="2 8" />
        <circle cx={SPINDLE_CX + 10} cy={SPINDLE_CY - 8} r={SPINDLE_RING.echoB} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={0.5} strokeDasharray="4 10" />
      </g>

      <g className="esi-ss-spindle-phases">
        <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={SPINDLE_RING.phase} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={1} />
        {TIME_MACHINE_BRAND.phases.map((phase, i) => {
          const [x, y] = polar(i * 90, SPINDLE_RING.phase - 22);
          const lit = i === (phaseLit >= 0 ? phaseLit : activePhase);
          return (
            <text
              key={phase}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={lit ? 11.5 : 10}
              letterSpacing={lit ? 3.8 : 3}
              fill={lit ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.42)"}
              className={lit ? "esi-ss-spindle-phase--active" : undefined}
            >
              {phase}
            </text>
          );
        })}
      </g>

      <g className="esi-ss-spindle-ring esi-ss-spindle-ring--outer">
        <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={SPINDLE_RING.tick} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={1} />
        {ticks.map((i) => {
          const angle = (i * 360) / 72;
          const major = i % 18 === 0;
          const long = i % 6 === 0;
          const innerR = major ? SPINDLE_RING.tick - 20 : long ? SPINDLE_RING.tick - 13 : SPINDLE_RING.tick - 5;
          const [x1, y1] = polar(angle, innerR);
          const [x2, y2] = polar(angle, SPINDLE_RING.tick);
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={major ? "rgba(255,255,255,0.8)" : long ? "rgba(255,255,255,0.42)" : "rgba(255,255,255,0.16)"}
              strokeWidth={major ? 1.6 : 1}
            />
          );
        })}
      </g>

      <g
        className="esi-ss-spindle-ring esi-ss-spindle-ring--moments"
        style={{ transform: `rotate(${momentRot}deg)`, transformOrigin: `${SPINDLE_CX}px ${SPINDLE_CY}px` }}
      >
        <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={SPINDLE_RING.moment} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={1} strokeDasharray="1 6" />

        {trail > 0 ? (
          <>
            <path
              d={chronicleArc(0, trail)}
              fill="none"
              stroke="rgba(255,255,255,0.32)"
              strokeWidth={1.4}
              strokeLinecap="round"
              className="esi-ss-spindle-trail"
            />
            <path
              d={chronicleArc(0, trail)}
              fill="none"
              stroke="var(--esi-signature, #ff5722)"
              strokeWidth={2.6}
              strokeLinecap="round"
              className="esi-ss-spindle-trail-accent"
              style={{ opacity: accentArc }}
            />
          </>
        ) : null}

        {TIME_MACHINE_GLYPHS.map((kind, glyphIdx) => {
          const angle = glyphIdx * DEG_PER_VERSION;
          const [x, y] = polar(angle, SPINDLE_RING.moment);
          const isActive = glyphIdx === idx;
          const passed = glyphIdx <= idx;
          return (
            <g key={kind} transform={`translate(${x} ${y})`}>
              {isActive ? (
                <>
                  <circle r="24" fill="none" stroke="rgba(255,87,34,0.35)" strokeWidth={1} />
                  <circle r="19" fill="none" stroke="rgba(255,255,255,0.92)" strokeWidth={1.4} />
                </>
              ) : (
                <circle
                  r="14"
                  fill="none"
                  stroke={passed ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.16)"}
                  strokeWidth={1}
                />
              )}
              <TimeMachineGlyph kind={kind} />
            </g>
          );
        })}
      </g>

      <g className="esi-ss-spindle-ring esi-ss-spindle-ring--mid">
        <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={SPINDLE_RING.midDash} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={1} strokeDasharray="5 10" />
      </g>

      <g className="esi-ss-spindle-needle">
        <line
          x1={SPINDLE_CX}
          y1={SPINDLE_CY}
          x2={SPINDLE_CX}
          y2={SPINDLE_CY - SPINDLE_RING.moment + 28}
          stroke="rgba(255,255,255,0.25)"
          strokeWidth={1}
          strokeDasharray="2 4"
        />
        <path
          d={`M ${SPINDLE_CX - 5} ${SPINDLE_CY - SPINDLE_RING.inner + 4} L ${SPINDLE_CX + 5} ${SPINDLE_CY - SPINDLE_RING.inner + 4} L ${SPINDLE_CX} ${SPINDLE_CY - (SPINDLE_RING.moment - 16)} Z`}
          fill="rgba(255,255,255,0.94)"
          stroke="rgba(255,255,255,1)"
          strokeWidth={0.8}
          strokeLinejoin="round"
        />
        <g transform={`translate(${SPINDLE_CX} ${SPINDLE_CY - SPINDLE_RING.moment + 38})`}>
          <rect x={-26} y={-10} width={52} height={20} rx={2} fill="rgba(6,6,8,0.97)" stroke="rgba(255,255,255,0.45)" strokeWidth={0.9} />
          <text
            x={0}
            y={4}
            textAnchor="middle"
            fontSize={9}
            letterSpacing={2.2}
            fill="rgba(255,255,255,0.98)"
            className={isLive ? "esi-ss-spindle-stamp--live" : undefined}
          >
            {stamp}
          </text>
        </g>
      </g>

      <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={SPINDLE_RING.inner} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={1} />
      {Array.from({ length: 24 }, (_, i) => i).map((i) => {
        const angle = i * 15;
        const long = i % 6 === 0;
        const innerR = long ? SPINDLE_RING.inner - 10 : SPINDLE_RING.inner - 4;
        const [x1, y1] = polar(angle, innerR);
        const [x2, y2] = polar(angle, SPINDLE_RING.inner);
        return (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={long ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.14)"} strokeWidth={1} />
        );
      })}

      <line x1={SPINDLE_CX - 16} y1={SPINDLE_CY} x2={SPINDLE_CX + 16} y2={SPINDLE_CY} stroke={STROKE_DIM} strokeWidth={0.8} />
      <line x1={SPINDLE_CX} y1={SPINDLE_CY - 16} x2={SPINDLE_CX} y2={SPINDLE_CY + 16} stroke={STROKE_DIM} strokeWidth={0.8} />

      <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={7.5} fill="#ffffff" />
      <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={7.5} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={1.3} className="esi-ss-spindle-pulse" />
      <text x={SPINDLE_CX} y={SPINDLE_CY + 26} textAnchor="middle" fontSize={9} letterSpacing={2.8} fill="rgba(255,255,255,0.9)">
        NOW
      </text>
    </svg>
  );
}
