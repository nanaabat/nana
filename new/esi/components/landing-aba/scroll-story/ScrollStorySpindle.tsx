"use client";

import { TIME_MACHINE_BRAND } from "@/lib/copy/time-machine";
import { TIME_MACHINE_GLYPHS, TimeMachineGlyph } from "@/components/time-machine/TimeMachineGlyphs";
import { chronicleArc } from "@/lib/landing/scroll-story-spindle";
import type { StoryboardSpindle } from "@/lib/landing/scroll-storyboard";
import {
  DEG_PER_VERSION,
  SPINDLE_CX,
  SPINDLE_CY,
  SPINDLE_RING,
  spindlePolar,
} from "@/lib/time-machine/spindle";
import { TM_HUB_FILL, TM_STAMP_BG, TM_STAMP_FG, tmInk } from "@/lib/theme/svg-ink";

type Props = StoryboardSpindle;

const BRANCH_R = SPINDLE_RING.moment - 30;
const ACCENT = "var(--esi-ss-accent, #86868b)";

/** Hero spindle scroll-driven extension for the CAD make story. */
export function ScrollStorySpindle({
  activeIdx,
  trailEndIdx,
  stamp,
  isLive,
  accentArc,
  activePhase,
  phaseLit,
  momentRot,
  accentTo,
  flashAt,
  branchFrom,
  branchTo,
  pulse,
}: Props) {
  const polar = (deg: number, r: number) => spindlePolar(SPINDLE_CX, SPINDLE_CY, deg, r);
  const ticks = Array.from({ length: 72 }, (_, i) => i);
  const idx = activeIdx < 0 ? -1 : Math.min(11, Math.round(activeIdx));
  const trail = Math.max(0, Math.min(11, trailEndIdx));
  const accent = Math.max(0, Math.min(11, accentTo));
  const branch = branchTo - branchFrom;
  const [branchHeadX, branchHeadY] = polar(branchTo * DEG_PER_VERSION, BRANCH_R);
  const [forkOuterX, forkOuterY] = polar(branchFrom * DEG_PER_VERSION, SPINDLE_RING.moment - 14);
  const [forkInnerX, forkInnerY] = polar(branchFrom * DEG_PER_VERSION, BRANCH_R);
  const pulseOn = pulse > 0 && pulse < 1;

  return (
    <svg viewBox="0 0 600 600" className="esi-ss-spindle-svg" aria-hidden>
      <g className="esi-ss-spindle-echoes">
        <circle cx={SPINDLE_CX - 18} cy={SPINDLE_CY + 22} r={SPINDLE_RING.echoA} fill="none" stroke={tmInk(0.14)} strokeWidth={0.8} strokeDasharray="2 8" />
        <circle cx={SPINDLE_CX + 10} cy={SPINDLE_CY - 8} r={SPINDLE_RING.echoB} fill="none" stroke={tmInk(0.12)} strokeWidth={0.7} strokeDasharray="4 10" />
      </g>

      <g className="esi-ss-spindle-phases">
        <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={SPINDLE_RING.phase} fill="none" stroke={tmInk(0.28)} strokeWidth={1.1} />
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
              fill={lit ? tmInk(0.98) : tmInk(0.58)}
              className={lit ? "esi-ss-spindle-phase--active" : undefined}
            >
              {phase}
            </text>
          );
        })}
      </g>

      <g className="esi-ss-spindle-ring esi-ss-spindle-ring--outer">
        <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={SPINDLE_RING.tick} fill="none" stroke={tmInk(0.38)} strokeWidth={1.2} />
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
              stroke={major ? tmInk(0.92) : long ? tmInk(0.55) : tmInk(0.28)}
              strokeWidth={major ? 1.6 : 1}
            />
          );
        })}
      </g>

      <g
        className="esi-ss-spindle-ring esi-ss-spindle-ring--moments"
        style={{ transform: `rotate(${momentRot}deg)`, transformOrigin: `${SPINDLE_CX}px ${SPINDLE_CY}px` }}
      >
        <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={SPINDLE_RING.moment} fill="none" stroke={tmInk(0.24)} strokeWidth={1.1} strokeDasharray="1 6" />

        {trail > 0.02 ? (
          <path
            d={chronicleArc(0, trail)}
            fill="none"
            stroke={tmInk(0.32)}
            strokeWidth={1.4}
            strokeLinecap="round"
            className="esi-ss-spindle-trail"
          />
        ) : null}
        {accent > 0.02 && accentArc > 0 ? (
          <path
            d={chronicleArc(0, accent)}
            fill="none"
            stroke={ACCENT}
            strokeWidth={2.6}
            strokeLinecap="round"
            className="esi-ss-spindle-trail-accent"
            style={{ opacity: accentArc }}
          />
        ) : null}

        {branch > 0.02 ? (
          <g className="esi-ss-spindle-branch">
            <line x1={forkOuterX} y1={forkOuterY} x2={forkInnerX} y2={forkInnerY} stroke={ACCENT} strokeWidth={2} strokeLinecap="round" />
            <path d={chronicleArc(branchFrom, branchTo, BRANCH_R)} fill="none" stroke={ACCENT} strokeWidth={2.6} strokeLinecap="round" />
            <circle cx={branchHeadX} cy={branchHeadY} r={13} fill="none" stroke={ACCENT} strokeWidth={1.6} />
            <circle cx={branchHeadX} cy={branchHeadY} r={4.5} fill={ACCENT} />
          </g>
        ) : null}

        {TIME_MACHINE_GLYPHS.map((kind, glyphIdx) => {
          const angle = glyphIdx * DEG_PER_VERSION;
          const [x, y] = polar(angle, SPINDLE_RING.moment);
          const isActive = glyphIdx === idx;
          const passed = glyphIdx <= Math.max(idx, Math.floor(trail));
          const flash =
            flashAt >= 0 && glyphIdx > 0 ? Math.max(0, 1 - Math.abs(flashAt - glyphIdx) * 1.4) : 0;
          return (
            <g key={kind} transform={`translate(${x} ${y})`}>
              {isActive ? (
                <>
                  <circle r="24" fill="none" stroke={tmInk(0.35)} strokeWidth={1.1} />
                  <circle r="19" fill="none" stroke={tmInk(0.98)} strokeWidth={1.6} />
                </>
              ) : (
                <circle
                  r="14"
                  fill="none"
                  stroke={passed ? tmInk(0.52) : tmInk(0.3)}
                  strokeWidth={1.1}
                />
              )}
              {flash > 0 ? (
                <circle r={18 + flash * 9} fill="none" stroke={ACCENT} strokeWidth={2} opacity={flash} />
              ) : null}
              <TimeMachineGlyph kind={kind} />
            </g>
          );
        })}
      </g>

      {pulseOn ? (
        <circle
          cx={SPINDLE_CX}
          cy={SPINDLE_CY - SPINDLE_RING.moment}
          r={22 + pulse * 30}
          fill="none"
          stroke={ACCENT}
          strokeWidth={2}
          opacity={Math.sin(Math.PI * pulse) * 0.9}
        />
      ) : null}

      <g className="esi-ss-spindle-ring esi-ss-spindle-ring--mid">
        <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={SPINDLE_RING.midDash} fill="none" stroke={tmInk(0.26)} strokeWidth={1.1} strokeDasharray="5 10" />
      </g>

      <g className="esi-ss-spindle-needle">
        <line
          x1={SPINDLE_CX}
          y1={SPINDLE_CY}
          x2={SPINDLE_CX}
          y2={SPINDLE_CY - SPINDLE_RING.moment + 28}
          stroke={tmInk(0.42)}
          strokeWidth={1}
          strokeDasharray="2 4"
        />
        <path
          d={`M ${SPINDLE_CX - 5} ${SPINDLE_CY - SPINDLE_RING.inner + 4} L ${SPINDLE_CX + 5} ${SPINDLE_CY - SPINDLE_RING.inner + 4} L ${SPINDLE_CX} ${SPINDLE_CY - (SPINDLE_RING.moment - 16)} Z`}
          fill={tmInk(0.94)}
          stroke={tmInk(1)}
          strokeWidth={0.8}
          strokeLinejoin="round"
        />
        <g transform={`translate(${SPINDLE_CX} ${SPINDLE_CY - SPINDLE_RING.moment + 38})`}>
          <rect x={-26} y={-10} width={52} height={20} rx={2} fill={TM_STAMP_BG} stroke={tmInk(0.45)} strokeWidth={0.9} />
          <text
            x={0}
            y={4}
            textAnchor="middle"
            fontSize={9}
            letterSpacing={2.2}
            fill={TM_STAMP_FG}
            className={isLive ? "esi-ss-spindle-stamp--live" : undefined}
          >
            {stamp}
          </text>
        </g>
      </g>

      <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={SPINDLE_RING.inner} fill="none" stroke={tmInk(0.38)} strokeWidth={1.1} />
      {Array.from({ length: 24 }, (_, i) => i).map((i) => {
        const angle = i * 15;
        const long = i % 6 === 0;
        const innerR = long ? SPINDLE_RING.inner - 10 : SPINDLE_RING.inner - 4;
        const [x1, y1] = polar(angle, innerR);
        const [x2, y2] = polar(angle, SPINDLE_RING.inner);
        return (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={long ? tmInk(0.72) : tmInk(0.26)} strokeWidth={1} />
        );
      })}

      <line x1={SPINDLE_CX - 16} y1={SPINDLE_CY} x2={SPINDLE_CX + 16} y2={SPINDLE_CY} stroke={tmInk(0.52)} strokeWidth={0.9} />
      <line x1={SPINDLE_CX} y1={SPINDLE_CY - 16} x2={SPINDLE_CX} y2={SPINDLE_CY + 16} stroke={tmInk(0.52)} strokeWidth={0.9} />

      <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={7.5} fill={TM_HUB_FILL} />
      <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={7.5} fill="none" stroke={tmInk(0.78)} strokeWidth={1.4} className="esi-ss-spindle-pulse" />
      <text x={SPINDLE_CX} y={SPINDLE_CY + 26} textAnchor="middle" fontSize={9} letterSpacing={2.8} fill={tmInk(0.95)}>
        NOW
      </text>
    </svg>
  );
}
