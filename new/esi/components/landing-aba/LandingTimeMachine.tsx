"use client";

/**
 * Landing chronograph scrub twelve saves on the spindle.
 * Drag or scroll to jump versions; release to return to live.
 */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import "@/components/doud-film/doud-film.css";
import { EsiTagline } from "@/components/brand/EsiTagline";
import { landing } from "@/components/landing-aba/landing-content";
import { CreationGeometry } from "@/components/time-machine-game/CreationGeometry";
import { TIME_MACHINE_GLYPHS, TimeMachineGlyph } from "@/components/time-machine/TimeMachineGlyphs";
import type { CreationForm, MoveDirection } from "@/lib/time-machine-game/creation-history";
import {
  DEG_PER_VERSION,
  SPINDLE_CX,
  SPINDLE_CY,
  SPINDLE_RING,
  VERSION_COUNT,
  indexFromPointer,
  phaseForIndex,
  spindlePolar,
  versionStamp,
} from "@/lib/time-machine/spindle";
import { TM_HUB_FILL, TM_STAMP_BG, TM_STAMP_FG, tmInk } from "@/lib/theme/svg-ink";
import { useMarketingStill } from "@/lib/theme/use-marketing-still";

const { timeMachine: copy } = landing;

function pointerIndex(clientX: number, clientY: number, rect: DOMRect, count: number) {
  const px = ((clientX - rect.left) / rect.width) * 600;
  const py = ((clientY - rect.top) / rect.height) * 600;
  const dx = px - SPINDLE_CX;
  const dy = py - SPINDLE_CY;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  const norm = ((deg % 360) + 360) % 360;
  return Math.round(norm / (360 / count)) % count;
}

function glyphForForm(form: CreationForm) {
  if (form === "idea") return "plan" as const;
  if (form === "assemble") return "cube" as const;
  if (form === "change") return "spline" as const;
  return "exploded" as const;
}

export type TimeMachinePuzzle = {
  index: number;
  forms: readonly CreationForm[];
  stamps: readonly string[];
  onStep?: (direction: MoveDirection) => void;
};

function chronicleArc(cx: number, cy: number, r: number, fromIdx: number, toIdx: number) {
  const start = fromIdx * DEG_PER_VERSION - 90;
  const end = toIdx * DEG_PER_VERSION - 90 + 4;
  const large = Math.abs(end - start) > 180 ? 1 : 0;
  const [x1, y1] = spindlePolar(cx, cy, start + 90, r);
  const [x2, y2] = spindlePolar(cx, cy, end + 90, r);
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

/** `quiet` keeps the dial as the hero visual and hides the caption under it. */
export function LandingTimeMachine({
  quiet = false,
  puzzle = null,
  center = null,
  tapeIndex = null,
}: {
  quiet?: boolean;
  puzzle?: TimeMachinePuzzle | null;
  /** Film sitting in the inner dial. Chrome around it stays. */
  center?: ReactNode | null;
  /** Controlled needle position. Stops the idle spin. */
  tapeIndex?: number | null;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const pauseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const still = useMarketingStill();
  const [activeIdx, setActiveIdx] = useState(0);
  const [isLive, setIsLive] = useState(true);
  const [scrubbing, setScrubbing] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0, mx: 0, my: 0 });

  const polar = (deg: number, r: number) => spindlePolar(SPINDLE_CX, SPINDLE_CY, deg, r);

  const bumpPause = useCallback(() => {
    if (pauseTimer.current) clearTimeout(pauseTimer.current);
    pauseTimer.current = setTimeout(() => {
      setIsLive(true);
      setActiveIdx(0);
    }, 4200);
  }, []);

  const selectIndex = useCallback(
    (idx: number) => {
      const clamped = ((idx % VERSION_COUNT) + VERSION_COUNT) % VERSION_COUNT;
      setActiveIdx(clamped);
      setIsLive(clamped === 0);
      bumpPause();
    },
    [bumpPause],
  );

  const onPointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (tapeIndex != null) return;
      if (puzzle) {
        if (!puzzle.onStep) return;
        const el = rootRef.current;
        if (!el) return;
        const target = pointerIndex(e.clientX, e.clientY, el.getBoundingClientRect(), puzzle.forms.length);
        if (target === puzzle.index) return;
        puzzle.onStep(target > puzzle.index ? "fast-forward" : "rewind");
        return;
      }
      const el = rootRef.current;
      if (!el) return;
      setScrubbing(true);
      setIsLive(false);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      selectIndex(indexFromPointer(SPINDLE_CX, SPINDLE_CY, e.clientX, e.clientY, el.getBoundingClientRect()));
    },
    [puzzle, selectIndex, tapeIndex],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (tapeIndex != null || puzzle || !scrubbing) return;
      const el = rootRef.current;
      if (!el) return;
      selectIndex(indexFromPointer(SPINDLE_CX, SPINDLE_CY, e.clientX, e.clientY, el.getBoundingClientRect()));
    },
    [scrubbing, selectIndex, puzzle, tapeIndex],
  );

  const onPointerUp = useCallback(() => setScrubbing(false), []);

  const onWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (tapeIndex != null) return;
      if (puzzle) {
        if (!puzzle.onStep) return;
        e.preventDefault();
        puzzle.onStep(e.deltaY > 0 ? "fast-forward" : "rewind");
        return;
      }
      e.preventDefault();
      setIsLive(false);
      setActiveIdx((prev) => {
        const next = prev + (e.deltaY > 0 ? 1 : -1);
        const clamped = ((next % VERSION_COUNT) + VERSION_COUNT) % VERSION_COUNT;
        bumpPause();
        return clamped;
      });
    },
    [bumpPause, puzzle, tapeIndex],
  );

  useEffect(() => {
    if (still || puzzle || tapeIndex != null || !isLive || scrubbing) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % VERSION_COUNT);
    }, 2800);
    return () => window.clearInterval(id);
  }, [still, puzzle, tapeIndex, isLive, scrubbing]);

  useEffect(() => () => {
    if (pauseTimer.current) clearTimeout(pauseTimer.current);
  }, []);

  useEffect(() => {
    if (!still) return;
    setParallax({ x: 0, y: 0, mx: 0, my: 0 });
  }, [still]);

  const onMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = rootRef.current;
    if (!el || scrubbing || still) return;
    const r = el.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    setParallax({ x: nx * 4.5, y: ny * -3.5, mx: nx, my: ny });
  }, [scrubbing, still]);

  const onLeave = useCallback(() => {
    setParallax({ x: 0, y: 0, mx: 0, my: 0 });
  }, []);

  const shownIdx = puzzle
    ? puzzle.index
    : tapeIndex != null
      ? ((tapeIndex % VERSION_COUNT) + VERSION_COUNT) % VERSION_COUNT
      : activeIdx;
  const stepDeg = puzzle ? 360 / Math.max(puzzle.forms.length, 1) : DEG_PER_VERSION;
  const momentRot = -shownIdx * stepDeg;
  const activePhase = phaseForIndex(shownIdx);
  const stamp = puzzle ? (puzzle.stamps[shownIdx] ?? "") : versionStamp(activeIdx, isLive, scrubbing);
  const ticks = Array.from({ length: 72 }, (_, i) => i);

  const stageStyle = {
    "--esi-tm-tilt-x": `${parallax.x}deg`,
    "--esi-tm-tilt-y": `${parallax.y}deg`,
    "--esi-tm-shift-x": `${parallax.mx * 16}px`,
    "--esi-tm-shift-y": `${parallax.my * 11}px`,
    "--esi-tm-moment-rot": `${momentRot}deg`,
  } as CSSProperties;

  return (
    <div
      ref={rootRef}
      className={`esi-landing__time-machine relative mx-auto w-full${scrubbing ? " is-scrubbing" : ""}${isLive ? " is-live" : ""}`}
      aria-labelledby="esi-hero-tm-title"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      <div
        className="esi-landing__time-machine-stage aspect-square w-full"
        style={stageStyle}
        role="group"
        aria-label="Scrub the Chronicle. Drag or scroll to jump between saved versions"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        <svg
          viewBox="0 0 600 600"
          className="esi-landing__time-machine-svg esi-landing__time-machine-enter h-full w-full"
          aria-hidden
        >
          <g className="esi-landing__time-machine-echoes" aria-hidden>
            <circle cx={SPINDLE_CX - 18} cy={SPINDLE_CY + 22} r={SPINDLE_RING.echoA} fill="none" stroke={tmInk(0.06)} strokeWidth={0.6} strokeDasharray="2 8" />
            <circle cx={SPINDLE_CX + 10} cy={SPINDLE_CY - 8} r={SPINDLE_RING.echoB} fill="none" stroke={tmInk(0.05)} strokeWidth={0.5} strokeDasharray="4 10" />
          </g>

          <g className="esi-landing__time-machine-phases">
            <circle
              cx={SPINDLE_CX}
              cy={SPINDLE_CY}
              r={SPINDLE_RING.phase}
              fill="none"
              stroke={tmInk(0.12)}
              strokeWidth={1}
            />
            {copy.phases.map((phase, i) => {
              const [x, y] = polar(i * 90, SPINDLE_RING.phase - 22);
              const lit = i === activePhase;
              return (
                <text
                  key={phase}
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={lit ? 11.5 : 10}
                  letterSpacing={lit ? 3.8 : 3}
                  fill={lit ? tmInk(0.95) : tmInk(0.42)}
                  className={lit ? "esi-landing__time-machine-phase--active" : undefined}
                >
                  {phase}
                </text>
              );
            })}
          </g>

          <g className="esi-landing__time-machine-ring esi-landing__time-machine-ring--outer">
            <circle
              cx={SPINDLE_CX}
              cy={SPINDLE_CY}
              r={SPINDLE_RING.tick}
              fill="none"
              stroke={tmInk(0.22)}
              strokeWidth={1}
            />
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
                  stroke={
                    major ? tmInk(0.8) : long ? tmInk(0.42) : tmInk(0.16)
                  }
                  strokeWidth={major ? 1.6 : 1}
                />
              );
            })}
          </g>

          <g className="esi-landing__time-machine-ring esi-landing__time-machine-ring--moments">
            <circle
              cx={SPINDLE_CX}
              cy={SPINDLE_CY}
              r={SPINDLE_RING.moment}
              fill="none"
              stroke={tmInk(0.1)}
              strokeWidth={1}
              strokeDasharray="1 6"
            />

            {shownIdx > 0 && !puzzle ? (
              <path
                d={chronicleArc(SPINDLE_CX, SPINDLE_CY, SPINDLE_RING.moment - 6, 0, shownIdx)}
                fill="none"
                stroke={tmInk(0.35)}
                strokeWidth={1.4}
                strokeLinecap="round"
                className="esi-landing__time-machine-trail"
              />
            ) : null}

            {(puzzle
              ? puzzle.forms.map((form, idx) => ({ idx, kind: glyphForForm(form), angle: idx * stepDeg }))
              : TIME_MACHINE_GLYPHS.map((kind, idx) => ({ idx, kind, angle: idx * DEG_PER_VERSION }))
            ).map(({ idx, kind, angle }) => {
              const [x, y] = polar(angle, SPINDLE_RING.moment);
              const isActive = idx === shownIdx;
              const passed = idx <= shownIdx;
              return (
                <g key={idx} transform={`translate(${x} ${y})`}>
                  {isActive ? (
                    <>
                      <circle
                        r="24"
                        fill="none"
                        stroke={tmInk(0.45)}
                        strokeWidth={1}
                        className="esi-landing__time-machine-glyph-halo"
                      />
                      <circle
                        r="19"
                        fill="none"
                        stroke={tmInk(0.9)}
                        strokeWidth={1.4}
                      />
                    </>
                  ) : (
                    <circle
                      r="14"
                      fill="none"
                      stroke={passed ? tmInk(0.35) : tmInk(0.16)}
                      strokeWidth={1}
                    />
                  )}
                  <TimeMachineGlyph kind={kind} />
                </g>
              );
            })}
          </g>

          <g className="esi-landing__time-machine-ring esi-landing__time-machine-ring--mid">
            <circle
              cx={SPINDLE_CX}
              cy={SPINDLE_CY}
              r={SPINDLE_RING.midDash}
              fill="none"
              stroke={tmInk(0.14)}
              strokeWidth={1}
              strokeDasharray="5 10"
            />
          </g>

          <g className="esi-landing__time-machine-needle">
            <line
              x1={SPINDLE_CX}
              y1={SPINDLE_CY}
              x2={SPINDLE_CX}
              y2={SPINDLE_CY - SPINDLE_RING.moment + 28}
              stroke={tmInk(0.25)}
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
              <rect
                x={-26}
                y={-10}
                width={52}
                height={20}
                rx={2}
                fill={TM_STAMP_BG}
                stroke={tmInk(0.45)}
                strokeWidth={0.9}
              />
              <text
                x={0}
                y={4}
                textAnchor="middle"
                fontSize={9}
                letterSpacing={2.2}
                fill={TM_STAMP_FG}
                className={isLive ? "esi-landing__time-machine-stamp--live" : undefined}
              >
                {stamp}
              </text>
            </g>
          </g>

          <circle
            cx={SPINDLE_CX}
            cy={SPINDLE_CY}
            r={SPINDLE_RING.inner}
            fill="none"
            stroke={tmInk(0.22)}
            strokeWidth={1}
          />
          {Array.from({ length: 24 }, (_, i) => i).map((i) => {
            const angle = i * 15;
            const long = i % 6 === 0;
            const innerR = long ? SPINDLE_RING.inner - 10 : SPINDLE_RING.inner - 4;
            const [x1, y1] = polar(angle, innerR);
            const [x2, y2] = polar(angle, SPINDLE_RING.inner);
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={long ? tmInk(0.55) : tmInk(0.14)}
                strokeWidth={1}
              />
            );
          })}

          {center ? null : (
            <>
          <line x1={SPINDLE_CX - 16} y1={SPINDLE_CY} x2={SPINDLE_CX + 16} y2={SPINDLE_CY} stroke={tmInk(0.38)} strokeWidth={0.8} />
          <line x1={SPINDLE_CX} y1={SPINDLE_CY - 16} x2={SPINDLE_CX} y2={SPINDLE_CY + 16} stroke={tmInk(0.38)} strokeWidth={0.8} />

          {puzzle ? (
            <g key={puzzle.forms[shownIdx] ?? "idea"} className="esi-tm-geo" transform={`translate(${SPINDLE_CX} ${SPINDLE_CY}) scale(2.15)`}>
              <CreationGeometry form={puzzle.forms[shownIdx] ?? "idea"} />
            </g>
          ) : (
            <circle cx={SPINDLE_CX} cy={SPINDLE_CY} r={7.5} fill={TM_HUB_FILL} />
          )}
            </>
          )}
          <circle
            cx={SPINDLE_CX}
            cy={SPINDLE_CY}
            r={7.5}
            fill="none"
            stroke={tmInk(0.55)}
            strokeWidth={1.3}
            className="esi-landing__time-machine-pulse"
          />
          <circle
            cx={SPINDLE_CX}
            cy={SPINDLE_CY}
            r={16}
            fill="none"
            stroke={tmInk(0.14)}
            strokeWidth={0.8}
            className="esi-landing__time-machine-pulse esi-landing__time-machine-pulse--outer"
          />
          {puzzle ? null : (
            <text
              x={SPINDLE_CX}
              y={SPINDLE_CY + 26}
              textAnchor="middle"
              fontSize={9}
              letterSpacing={2.8}
              fill={tmInk(0.9)}
            >
              {copy.nowLabel}
            </text>
          )}
        </svg>
        {center ? <div className="esi-doud-film-slot">{center}</div> : null}
      </div>

      {quiet ? (
        <h2 id="esi-hero-tm-title" className="sr-only">
          <EsiTagline />
        </h2>
      ) : (
        <div className="esi-landing__time-machine-copy">
          <h2 id="esi-hero-tm-title" className="esi-landing__time-machine-title">
            <EsiTagline />
          </h2>
          <p className="esi-landing__time-machine-hint esi-landing__doud-remembers">{landing.hero.remembers}</p>
        </div>
      )}
    </div>
  );
}
