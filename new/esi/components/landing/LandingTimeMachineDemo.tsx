"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { landing } from "@/components/landing/landing-content";

type Lane = 0 | 1 | 2;
type Node = {
  id: string;
  t: number;
  x: number;
  y: number;
  lane: Lane;
  date: string;
  version: number;
  features: ("sketch" | "door" | "window" | "trim" | "ship")[];
};

const NODES: Node[] = [
  { id: "n1", t: 0.04, x: 48, y: 92, lane: 0, date: "Apr 05", version: 1, features: [] },
  { id: "n2", t: 0.16, x: 148, y: 92, lane: 0, date: "Apr 12", version: 8, features: ["sketch"] },
  { id: "n3", t: 0.3, x: 268, y: 92, lane: 0, date: "Apr 19", version: 15, features: ["door"] },
  { id: "n4", t: 0.44, x: 388, y: 92, lane: 0, date: "Apr 22", version: 19, features: ["door"] },
  { id: "n5", t: 0.52, x: 488, y: 92, lane: 0, date: "Apr 26", version: 23, features: ["door", "window"] },
  { id: "n6", t: 0.58, x: 598, y: 148, lane: 1, date: "Apr 28", version: 24, features: ["door"] },
  { id: "n7", t: 0.68, x: 718, y: 148, lane: 1, date: "May 03", version: 26, features: ["door", "trim"] },
  { id: "n8", t: 0.78, x: 838, y: 148, lane: 1, date: "May 10", version: 29, features: ["door", "trim", "ship"] },
  { id: "n9", t: 0.62, x: 598, y: 212, lane: 2, date: "Apr 28", version: 25, features: ["window"] },
  { id: "n10", t: 0.74, x: 718, y: 212, lane: 2, date: "May 03", version: 27, features: ["window", "trim"] },
  { id: "n11", t: 0.9, x: 908, y: 92, lane: 0, date: "May 17", version: 31, features: ["door", "window", "ship"] },
];

const DATE_MARKS = [
  { label: "Apr 05", t: 0.04 },
  { label: "Apr 12", t: 0.16 },
  { label: "Apr 19", t: 0.3 },
  { label: "Apr 26", t: 0.52 },
  { label: "May 03", t: 0.72 },
  { label: "May 10", t: 0.84 },
  { label: "May 17", t: 0.92 },
];

const EDGES: Array<[string, string]> = [
  ["n1", "n2"],
  ["n2", "n3"],
  ["n3", "n4"],
  ["n4", "n5"],
  ["n5", "n6"],
  ["n6", "n7"],
  ["n7", "n8"],
  ["n5", "n9"],
  ["n9", "n10"],
  ["n5", "n11"],
];

const NODE_MAP = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<string, Node>;

const STROKE = "rgba(255,255,255,0.88)";
const STROKE_DIM = "rgba(255,255,255,0.34)";

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function edgePath(a: Node, b: Node): string {
  if (a.lane === b.lane && a.y === b.y) {
    return `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
  }
  const midX = (a.x + b.x) / 2;
  return `M ${a.x} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}`;
}

function edgeMidT(a: Node, b: Node): number {
  return (a.t + b.t) / 2;
}

function activeNode(progress: number): Node {
  let best = NODES[0]!;
  let bestDist = Infinity;
  for (const n of NODES) {
    const d = Math.abs(n.t - progress);
    if (d < bestDist) {
      bestDist = d;
      best = n;
    }
  }
  return best;
}

function MiniCar({
  features,
  lit,
}: {
  features: Node["features"];
  lit: number;
}) {
  const door = features.includes("door");
  const window = features.includes("window");
  const body = "M 8 44 L 8 34 L 22 26 L 48 22 L 88 22 L 108 30 L 120 36 L 120 44 Z";
  const cabin = "M 34 34 L 44 24 L 78 24 L 92 34 Z";

  return (
    <svg viewBox="0 0 128 56" className="esi-tm-demo__car" aria-hidden>
      <g style={{ opacity: 0.35 + lit * 0.65 }}>
        <circle cx="28" cy="44" r="7" fill="none" stroke={STROKE_DIM} strokeWidth="1.2" />
        <circle cx="100" cy="44" r="7" fill="none" stroke={STROKE_DIM} strokeWidth="1.2" />
        <path d={body} fill="none" stroke={STROKE_DIM} strokeWidth="1.3" />
        {!window ? <path d={cabin} fill="none" stroke={STROKE_DIM} strokeWidth="1" /> : null}
        {window ? (
          <path d={cabin} fill="rgba(255,255,255,0.1)" stroke={STROKE} strokeWidth="2" style={{ opacity: lit }} />
        ) : null}
        {door ? (
          <rect
            x="48"
            y="34"
            width="28"
            height="10"
            rx="1"
            fill="rgba(255,255,255,0.08)"
            stroke={STROKE}
            strokeWidth="2"
            style={{ opacity: lit }}
          />
        ) : null}
      </g>
    </svg>
  );
}

export function LandingTimeMachineDemo() {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollTrackRef = useRef<HTMLDivElement>(null);
  const scrubTrackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0.52);
  const [spread, setSpread] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);
  const rafRef = useRef(0);
  const startRef = useRef(0);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const active = activeNode(progress);
  const lit = useCallback((nodeT: number) => clamp01(1 - Math.abs(nodeT - progress) * 14), [progress]);

  const setFromClientX = useCallback((clientX: number) => {
    const track = scrubTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    setProgress(clamp01((clientX - rect.left) / rect.width));
  }, []);

  const updateSpread = useCallback(() => {
    const track = scrollTrackRef.current;
    if (!track) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setSpread(1);
      return;
    }
    const rect = track.getBoundingClientRect();
    const scrollable = track.offsetHeight - window.innerHeight;
    if (scrollable <= 8) {
      setSpread(1);
      return;
    }
    setSpread(clamp01(-rect.top / scrollable));
  }, []);

  useEffect(() => {
    updateSpread();
    window.addEventListener("scroll", updateSpread, { passive: true });
    window.addEventListener("resize", updateSpread, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateSpread);
      window.removeEventListener("resize", updateSpread);
    };
  }, [updateSpread]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setAutoPlay(false);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => setAutoPlay(entry?.isIntersecting ?? false),
      { threshold: 0.35 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!autoPlay || dragging) {
      cancelAnimationFrame(rafRef.current);
      return;
    }
    const duration = 16000;
    startRef.current = performance.now() - progressRef.current * duration;

    const tick = (now: number) => {
      const p = ((now - startRef.current) % duration) / duration;
      setProgress(p);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [autoPlay, dragging]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    setDragging(true);
    setAutoPlay(false);
    setFromClientX(e.clientX);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setFromClientX(e.clientX);
  };

  const onPointerUp = () => setDragging(false);

  const thumbLeft = `${progress * 100}%`;
  const activeLit = lit(active.t);

  const spreadStyle = { "--esi-tm-spread": spread } as CSSProperties;

  return (
    <div ref={scrollTrackRef} className="esi-tm-demo-track" style={spreadStyle}>
      <div className="esi-tm-demo-sticky">
        <div
          ref={rootRef}
          className="esi-tm-demo"
          aria-label={`${landing.timeMachineDemo.title} — scrub every version on the Chronicle`}
        >
      <div className="esi-tm-demo__dates" aria-hidden>
        {DATE_MARKS.map((d) => (
          <span
            key={d.label}
            className={`esi-tm-demo__date ${Math.abs(d.t - progress) < 0.07 ? "is-active" : ""}`}
            style={{ left: `${d.t * 100}%` }}
          >
            {d.label}
          </span>
        ))}
      </div>

      <div className="esi-tm-demo__graph">
        <svg viewBox="0 0 960 260" className="esi-tm-demo__svg" preserveAspectRatio="xMidYMid meet" aria-hidden>
          <defs>
            <marker id="esi-tm-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
              <path d="M0,0 L8,4 L0,8 z" fill="rgba(255,255,255,0.55)" />
            </marker>
            <radialGradient id="esi-tm-glow">
              <stop offset="0%" stopColor="rgba(255,255,255,0.35)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </radialGradient>
          </defs>

          {EDGES.map(([from, to]) => {
            const a = NODE_MAP[from]!;
            const b = NODE_MAP[to]!;
            const mid = edgeMidT(a, b);
            const edgeLit = progress >= mid - 0.02 ? clamp01((progress - (mid - 0.02)) * 12) : 0;
            return (
              <path
                key={`${from}-${to}`}
                d={edgePath(a, b)}
                fill="none"
                stroke={edgeLit > 0.08 ? STROKE : STROKE_DIM}
                strokeWidth={edgeLit > 0.5 ? 1.5 : 1.1}
                strokeOpacity={0.25 + edgeLit * 0.75}
                markerEnd={edgeLit > 0.4 ? "url(#esi-tm-arrow)" : undefined}
                pathLength={1}
                strokeDasharray={1}
                style={{ strokeDashoffset: 1 - edgeLit }}
              />
            );
          })}

          {NODES.map((n) => {
            const nodeLit = lit(n.t);
            const isActive = n.id === active.id;
            return (
              <g key={n.id} transform={`translate(${n.x}, ${n.y})`}>
                {isActive ? (
                  <circle r={28} fill="url(#esi-tm-glow)" className="esi-tm-demo__node-glow" />
                ) : null}
                <g
                  style={{
                    opacity: 0.4 + nodeLit * 0.6,
                    transform: `scale(${0.88 + nodeLit * 0.12})`,
                  }}
                >
                  <rect
                    x={-22}
                    y={-18}
                    width={44}
                    height={36}
                    rx={isActive ? 8 : 5}
                    fill="none"
                    stroke={isActive ? STROKE : `rgba(255,255,255,${0.22 + nodeLit * 0.5})`}
                    strokeWidth={isActive ? 2 : 1}
                    className={isActive ? "esi-tm-demo__node-box--active" : undefined}
                  />
                </g>
                <circle
                  r={isActive ? 5 : 3}
                  fill={isActive ? STROKE : `rgba(255,255,255,${0.35 + nodeLit * 0.6})`}
                  className={isActive ? "esi-tm-demo__node-core--active" : undefined}
                />
              </g>
            );
          })}

          <g className="esi-tm-demo__scrub-line">
            <line
              x1={48}
              y1={238}
              x2={48 + progress * 860}
              y2={238}
              stroke={STROKE}
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <circle cx={48 + progress * 860} cy={238} r={6} fill={STROKE} />
            <circle cx={48 + progress * 860} cy={238} r={11} fill="none" stroke={STROKE} strokeWidth="0.6" opacity={0.45} />
          </g>
        </svg>

        <div
          className="esi-tm-demo__card"
          style={{
            left: `${(active.x / 960) * 100}%`,
            top: active.lane === 0 ? "54%" : active.lane === 1 ? "62%" : "78%",
            opacity: 0.5 + activeLit * 0.5,
            transform: `translate(-50%, -50%) scale(${0.94 + activeLit * 0.06})`,
          }}
        >
          <p className="esi-tm-demo__card-date">{active.date}</p>
          <p className="esi-tm-demo__card-ver">Version {active.version}</p>
          <MiniCar features={active.features} lit={activeLit} />
          {active.features.length > 0 ? (
            <ul className="esi-tm-demo__card-tags" aria-hidden>
              {active.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <div
        ref={scrubTrackRef}
        className="esi-tm-demo__track"
        role="slider"
        aria-label={landing.timeMachineDemo.scrubLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="esi-tm-demo__track-rail" />
        <div className="esi-tm-demo__track-fill" style={{ width: thumbLeft }} />
        <div className="esi-tm-demo__track-thumb" style={{ left: thumbLeft }} />
      </div>
        </div>
      </div>
    </div>
  );
}
