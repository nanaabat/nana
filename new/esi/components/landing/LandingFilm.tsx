"use client";

import { useEffect, useRef, useState } from "react";
import { LandingCta } from "@/components/landing/LandingCta";

/**
 * Film beat — four corner scenes float in (no cards). Each scene is one
 * visual sentence: start → live update → two branches → ship.
 */

const INK = "rgba(255,255,255,0.92)";
const STROKE = "rgba(255,255,255,0.78)";
const DIM = "rgba(255,255,255,0.38)";
const FAINT = "rgba(255,255,255,0.16)";

const CAR_BODY =
  "M 24 118 L 24 98 L 44 86 L 78 74 L 128 74 L 158 86 L 184 96 L 184 118 Z";
const CAR_CABIN = "M 58 94 L 72 78 L 118 78 L 134 94 Z";
const CAR_DOOR = { x: 76, y: 96, w: 44, h: 16 };

function FilmBrackets({ w, h, pad = 10 }: { w: number; h: number; pad?: number }) {
  const bl = 16;
  const x0 = pad;
  const y0 = pad;
  const x1 = w - pad;
  const y1 = h - pad;
  const corners = [
    [x0, y0, 1, 1],
    [x1, y0, -1, 1],
    [x0, y1, 1, -1],
    [x1, y1, -1, -1],
  ] as const;

  return (
    <g className="esi-film-brackets" stroke="rgba(255,255,255,0.42)" strokeWidth="1.35" fill="none" strokeLinecap="round">
      {corners.map(([bx, by, dx, dy], i) => (
        <path key={i} d={`M ${bx} ${by + dy * bl} L ${bx} ${by} L ${bx + dx * bl} ${by}`} />
      ))}
    </g>
  );
}

function FilmBeat({ x, y, children, anchor = "start" }: { x: number; y: number; children: string; anchor?: "start" | "middle" | "end" }) {
  return (
    <text
      className="esi-film-beat"
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize="9"
      fontWeight="600"
      letterSpacing="3.2"
      fill="rgba(255,255,255,0.72)"
    >
      {children}
    </text>
  );
}

function MiniCar({
  cx,
  cy,
  scale = 1,
  door = false,
  window = false,
  className,
}: {
  cx: number;
  cy: number;
  scale?: number;
  door?: boolean;
  window?: boolean;
  className?: string;
}) {
  return (
    <g className={className} transform={`translate(${cx}, ${cy}) scale(${scale}) translate(-104, -60)`}>
      <circle cx="44" cy="118" r="10" fill="none" stroke={STROKE} strokeWidth="1.3" />
      <circle cx="156" cy="118" r="10" fill="none" stroke={STROKE} strokeWidth="1.3" />
      <path d={CAR_BODY} fill="none" stroke={DIM} strokeWidth="1.25" strokeLinejoin="round" />
      {window ? (
        <path d={CAR_CABIN} fill="rgba(255,255,255,0.1)" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      ) : (
        <path d={CAR_CABIN} fill="none" stroke={DIM} strokeWidth="1" strokeLinejoin="round" />
      )}
      {door ? (
        <path
          d={`M ${CAR_DOOR.x} ${CAR_DOOR.y + CAR_DOOR.h} L ${CAR_DOOR.x} ${CAR_DOOR.y} L ${CAR_DOOR.x + CAR_DOOR.w} ${CAR_DOOR.y} L ${CAR_DOOR.x + CAR_DOOR.w} ${CAR_DOOR.y + CAR_DOOR.h}`}
          fill="none"
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      ) : null}
    </g>
  );
}

/** START — one car appears; first save on the clock. */
function CanvasV01() {
  return (
    <svg viewBox="0 0 320 220" className="esi-film-svg h-full w-full" aria-hidden>
      <FilmBrackets w={320} h={220} />
      <FilmBeat x={22} y={34}>
        START
      </FilmBeat>
      <text x={22} y={48} fontSize="7" letterSpacing="2.2" fill={DIM}>
        v01 · first lines
      </text>

      <g className="esi-film-v01-hero">
        <MiniCar cx={92} cy={132} scale={1.3} className="esi-film-v01-car" />
        <line x1={28} y1={168} x2={210} y2={168} stroke={FAINT} strokeWidth="1" />
      </g>

      <g className="esi-film-v01-ghost" opacity={0.45}>
        <rect x={34} y={58} width={40} height={22} fill="none" stroke={DIM} strokeWidth="0.9" />
        <rect x={48} y={52} width={40} height={22} fill="none" stroke={DIM} strokeWidth="0.9" />
        <line x1={34} y1={58} x2={48} y2={52} stroke={DIM} strokeWidth="0.8" />
        <text x={96} y={50} fontSize="6" letterSpacing="1.8" fill={DIM}>
          4 views
        </text>
      </g>
    </svg>
  );
}

/** LIVE — Alex’s roof lands on your screen. */
function CanvasCollabUpdate() {
  return (
    <svg viewBox="0 0 320 220" className="esi-film-svg h-full w-full" aria-hidden>
      <FilmBrackets w={320} h={220} />
      <FilmBeat x={298} y={34} anchor="end">
        LIVE
      </FilmBeat>
      <text x={298} y={48} textAnchor="end" fontSize="7" letterSpacing="2.2" fill={DIM}>
        same file · two editors
      </text>

      <g className="esi-film-collab-car">
        <MiniCar cx={228} cy={132} scale={1.3} door window />
      </g>

      <path
        className="esi-film-collab-roof esi-film-draw"
        pathLength={1}
        d="M 198 108 C 214 92, 232 84, 252 84 L 268 96"
        fill="none"
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle className="esi-film-collab-roof-dot" cx={252} cy={84} r={5} fill={INK} />

      <g className="esi-film-collab-callout">
        <circle className="esi-film-collab-avatar" cx={268} cy={58} r={11} fill="rgba(255,255,255,0.1)" stroke={INK} strokeWidth="1.1" />
        <text x={268} y={62} textAnchor="middle" fontSize="9" fontWeight="700" fill={INK}>
          A
        </text>
        <path className="esi-film-draw" pathLength={1} d="M 258 68 L 262 88" fill="none" stroke={INK} strokeWidth="1.1" strokeDasharray="3 3" />
        <text x={272} y={78} fontSize="8" fontWeight="600" letterSpacing="1.2" fill={INK}>
          roof
        </text>
      </g>

      <g className="esi-film-collab-rail">
        <line x1={108} y1={188} x2={292} y2={188} stroke={FAINT} strokeWidth="1" />
        <line className="esi-film-collab-sync" pathLength={1} x1={140} y1={188} x2={268} y2={188} stroke={INK} strokeWidth="1.3" strokeDasharray="4 6" />
        <circle className="esi-film-collab-dot esi-film-collab-dot--you" cx={140} cy={188} r={4.5} fill={INK} />
        <circle className="esi-film-collab-dot esi-film-collab-dot--alex" cx={268} cy={188} r={4.5} fill={INK} />
        <circle className="esi-film-collab-ping" cx={268} cy={188} r={9} fill="none" stroke={INK} strokeWidth="0.7" />
      </g>
    </svg>
  );
}

/** TWO WAYS — fork into your line and Alex’s line. */
function CanvasBranchFork() {
  return (
    <svg viewBox="0 0 320 220" className="esi-film-svg h-full w-full" aria-hidden>
      <FilmBrackets w={320} h={220} />
      <FilmBeat x={22} y={34}>
        TWO WAYS
      </FilmBeat>
      <text x={22} y={48} fontSize="7" letterSpacing="2.2" fill={DIM}>
        keep both · or merge later
      </text>

      <line className="esi-film-fork-spine esi-film-draw" pathLength={1} x1={28} y1={128} x2={118} y2={128} stroke={STROKE} strokeWidth="1.5" />
      {[52, 84, 118].map((x, i) => (
        <circle key={x} className={`esi-film-fork-dot esi-film-fork-dot--${i + 1}`} cx={x} cy={128} r={4} fill={INK} />
      ))}
      <circle className="esi-film-fork-travel" cx={28} cy={128} r={5.5} fill={INK} />
      <circle className="esi-film-fork-mid" cx={118} cy={128} r={5} fill={INK} />

      <path className="esi-film-fork-branch esi-film-fork-branch--you esi-film-draw" pathLength={1} d="M 118 128 C 142 128, 156 168, 198 168" fill="none" stroke={INK} strokeWidth="1.4" />
      <path className="esi-film-fork-branch esi-film-fork-branch--alex esi-film-draw" pathLength={1} d="M 118 128 C 142 128, 156 78, 198 78" fill="none" stroke={DIM} strokeWidth="1.4" strokeDasharray="5 4" />

      <MiniCar cx={208} cy={168} scale={1} door className="esi-film-fork-end esi-film-fork-end--you" />
      <MiniCar cx={208} cy={78} scale={1} window className="esi-film-fork-end esi-film-fork-end--alex" />

      <text className="esi-film-fork-label esi-film-fork-label--you" x={214} y={192} fontSize="7" letterSpacing="2.2" fill="rgba(255,255,255,0.8)">
        YOU
      </text>
      <text className="esi-film-fork-label esi-film-fork-label--alex" x={214} y={62} fontSize="7" letterSpacing="2.2" fill={DIM}>
        ALEX
      </text>
    </svg>
  );
}

/** SHIP — final line rolls forward. */
function CanvasV12() {
  return (
    <svg viewBox="0 0 320 220" className="esi-film-svg h-full w-full" aria-hidden>
      <FilmBrackets w={320} h={220} />
      <FilmBeat x={298} y={34} anchor="end">
        SHIP
      </FilmBeat>
      <text x={298} y={48} textAnchor="end" fontSize="7" letterSpacing="2.2" fill={DIM}>
        v12 · drive test
      </text>

      <line x1={28} y1={178} x2={292} y2={178} stroke={FAINT} strokeWidth="1" />

      <g className="esi-film-ship-streaks">
        <line className="esi-film-ship-line esi-film-ship-line--1" x1={118} y1={108} x2={162} y2={108} stroke={DIM} strokeWidth="1.2" strokeLinecap="round" />
        <line className="esi-film-ship-line esi-film-ship-line--2" x1={112} y1={128} x2={168} y2={128} stroke={STROKE} strokeWidth="1.3" strokeLinecap="round" />
        <line className="esi-film-ship-line esi-film-ship-line--3" x1={122} y1={148} x2={158} y2={148} stroke={DIM} strokeWidth="1.1" strokeLinecap="round" />
      </g>

      <g className="esi-film-ship-car">
        <MiniCar cx={228} cy={138} scale={1.3} door window />
        <g className="esi-film-ship-lights">
          <circle className="esi-film-ship-beam-core" cx={292} cy={118} r={4} fill={INK} />
          <line className="esi-film-ship-beam" x1={296} y1={116} x2={312} y2={110} stroke="rgba(255,255,255,0.55)" strokeWidth="1.1" strokeLinecap="round" />
          <line className="esi-film-ship-beam" x1={296} y1={120} x2={312} y2={120} stroke="rgba(255,255,255,0.55)" strokeWidth="1.1" strokeLinecap="round" />
        </g>
        <circle className="esi-film-ship-wheel-blur" cx={188} cy={168} r={12} fill="none" stroke={DIM} strokeWidth="0.7" strokeDasharray="3 3" />
        <circle className="esi-film-ship-wheel-blur" cx={308} cy={168} r={12} fill="none" stroke={DIM} strokeWidth="0.7" strokeDasharray="3 3" />
      </g>
    </svg>
  );
}

const CORNERS = [
  { id: "tl", Visual: CanvasV01 },
  { id: "tr", Visual: CanvasCollabUpdate },
  { id: "bl", Visual: CanvasBranchFork },
  { id: "br", Visual: CanvasV12 },
] as const;

export function LandingFilm() {
  const ref = useRef<HTMLElement>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setActive(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={ref} className={`esi-landing__film ${active ? "is-active" : ""}`} aria-labelledby="film-title">
      <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
        <div className="esi-landing__film-stage">
          <div className="esi-landing__film-void" aria-hidden />

          {CORNERS.map((c) => (
            <figure key={c.id} className={`esi-landing__film-canvas esi-landing__film-canvas--${c.id}`}>
              <c.Visual />
            </figure>
          ))}

          <div className="esi-landing__film-text">
            <h2 id="film-title" className="esi-landing__film-headline">
              Every memory, finally yours.
            </h2>
            <LandingCta variant="film" />
          </div>
        </div>
      </div>
    </section>
  );
}
