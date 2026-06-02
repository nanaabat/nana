"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Landing — "Get the highlights." carousel.
 *
 * Sits directly under the hero so a designer who scrolls down immediately
 * gets a polished feature reel: capture · restore · branch · compare · sync.
 *
 * Each panel is a single composed monochrome SVG illustration with a short
 * headline above and a fine-print one-liner below. Auto-cycles every 5s
 * with a play/pause toggle and dot navigation, exactly like Apple's product
 * highlights carousel.
 */

type HighlightKind = "capture" | "restore" | "branch" | "compare" | "anywhere";

type Highlight = {
  id: HighlightKind;
  headline: string;
  fine: string;
};

const HIGHLIGHTS: Highlight[] = [
  {
    id: "capture",
    headline: "Every save becomes a moment.",
    fine: "Captured automatically — keep working",
  },
  {
    id: "restore",
    headline: "Travel back. Instantly.",
    fine: "Pick any moment — you're there",
  },
  {
    id: "branch",
    headline: "Branch without losing direction.",
    fine: "Try the wild idea · keep the safe one · decide later",
  },
  {
    id: "compare",
    headline: "Compare any two versions.",
    fine: "See what changed · and what didn't",
  },
  {
    id: "anywhere",
    headline: "Web. Desktop. Same project.",
    fine: "Pair your folder once · work where you are",
  },
];

const CYCLE_MS = 5500;

const STROKE = "rgba(255,255,255,0.85)";
const STROKE_DIM = "rgba(255,255,255,0.32)";
const PANEL_BG = "rgba(20,22,28,0.95)";

function CaptureVisual() {
  const dots = [110, 220, 330, 440, 550, 660];
  return (
    <svg viewBox="0 0 800 360" className="h-full w-full" aria-hidden>
      <line x1="60" y1="220" x2="740" y2="220" stroke={STROKE_DIM} strokeWidth={1} />
      {dots.map((x, i) => (
        <g key={i}>
          <rect x={x - 28} y={120} width="56" height="44" rx={3} fill={PANEL_BG} stroke={STROKE_DIM} strokeWidth={1} />
          <line x1={x - 18} y1={134} x2={x + 18} y2={134} stroke={STROKE_DIM} strokeWidth={1} />
          <line x1={x - 18} y1={142} x2={x + 10} y2={142} stroke={STROKE_DIM} strokeWidth={1} />
          <line x1={x - 18} y1={150} x2={x + 14} y2={150} stroke={STROKE_DIM} strokeWidth={1} />
          <line x1={x} y1={164} x2={x} y2={215} stroke={STROKE_DIM} strokeWidth={1} />
          <circle cx={x} cy={220} r={5} fill={STROKE} />
          <text x={x} y={252} textAnchor="middle" fontSize={9} letterSpacing={1.5} fill="rgba(255,255,255,0.55)">
            v0{i + 1}
          </text>
        </g>
      ))}
      <g>
        <circle cx={730} cy={220} r={9} fill="rgba(255,255,255,0.95)" />
        <circle cx={730} cy={220} r={9} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={1.2} className="esi-landing__time-machine-pulse" />
        <text x={730} y={252} textAnchor="middle" fontSize={9} letterSpacing={2} fill="rgba(255,255,255,0.85)">
          NOW
        </text>
      </g>
    </svg>
  );
}

function RestoreVisual() {
  const dots = [120, 220, 320, 420, 520, 620, 720];
  const pointerX = 320;
  return (
    <svg viewBox="0 0 800 360" className="h-full w-full" aria-hidden>
      <line x1="60" y1="240" x2="740" y2="240" stroke={STROKE_DIM} strokeWidth={1} />
      {dots.map((x, i) => {
        const past = x <= pointerX;
        return (
          <g key={i}>
            <circle cx={x} cy={240} r={past ? 5 : 4} fill={past ? STROKE : STROKE_DIM} />
            <text x={x} y={272} textAnchor="middle" fontSize={9} letterSpacing={1.5} fill={past ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.35)"}>
              v0{i + 1}
            </text>
          </g>
        );
      })}
      <g>
        <path d={`M ${pointerX - 10} 220 L ${pointerX + 10} 220 L ${pointerX} 235 Z`} fill="rgba(255,255,255,0.95)" />
        <line x1={pointerX} y1={170} x2={pointerX} y2={215} stroke={STROKE_DIM} strokeWidth={1} strokeDasharray="2 3" />
      </g>
      <g>
        <rect x={pointerX - 80} y={70} width="160" height="100" rx={4} fill={PANEL_BG} stroke={STROKE} strokeWidth={1} />
        <text x={pointerX} y={95} textAnchor="middle" fontSize={10} letterSpacing={2} fill="rgba(255,255,255,0.95)">
          v03
        </text>
        <line x1={pointerX - 60} y1={115} x2={pointerX + 60} y2={115} stroke={STROKE_DIM} strokeWidth={1} />
        <line x1={pointerX - 60} y1={130} x2={pointerX + 40} y2={130} stroke={STROKE_DIM} strokeWidth={1} />
        <line x1={pointerX - 60} y1={145} x2={pointerX + 50} y2={145} stroke={STROKE_DIM} strokeWidth={1} />
      </g>
      <g transform="translate(400, 320)">
        <text textAnchor="middle" fontSize={10} letterSpacing={4} fill="rgba(255,255,255,0.55)">
          RESTORED
        </text>
      </g>
    </svg>
  );
}

function BranchVisual() {
  return (
    <svg viewBox="0 0 800 360" className="h-full w-full" aria-hidden>
      <line x1="60" y1="200" x2="320" y2="200" stroke={STROKE} strokeWidth={1} />
      {[100, 180, 260].map((x) => (
        <circle key={`trunk-${x}`} cx={x} cy={200} r={4} fill={STROKE} />
      ))}
      <circle cx={320} cy={200} r={7} fill="rgba(255,255,255,0.95)" stroke={STROKE} strokeWidth={1} />

      {/* Top branch — experiment */}
      <path d="M 320 200 C 360 200, 380 110, 440 110 L 720 110" stroke={STROKE} strokeWidth={1} fill="none" />
      {[480, 560, 640, 720].map((x) => (
        <circle key={`top-${x}`} cx={x} cy={110} r={4} fill={STROKE} />
      ))}
      <text x={720} y={92} textAnchor="end" fontSize={10} letterSpacing={3} fill="rgba(255,255,255,0.75)">
        EXPERIMENT
      </text>

      {/* Bottom branch — main (current) */}
      <path d="M 320 200 C 360 200, 380 290, 440 290 L 720 290" stroke={STROKE_DIM} strokeWidth={1} fill="none" strokeDasharray="4 4" />
      {[480, 560, 640, 720].map((x) => (
        <circle key={`bot-${x}`} cx={x} cy={290} r={4} fill={STROKE_DIM} />
      ))}
      <text x={720} y={314} textAnchor="end" fontSize={10} letterSpacing={3} fill="rgba(255,255,255,0.45)">
        MAIN
      </text>
    </svg>
  );
}

function CompareVisual() {
  return (
    <svg viewBox="0 0 800 360" className="h-full w-full" aria-hidden>
      {/* Left frame v05 */}
      <g>
        <rect x={70} y={50} width={310} height={260} rx={6} fill="none" stroke={STROKE_DIM} strokeWidth={1} />
        <text x={90} y={80} fontSize={11} letterSpacing={2} fill="rgba(255,255,255,0.65)">v05</text>
        <rect x={100} y={110} width={250} height={170} rx={2} fill="none" stroke={STROKE_DIM} strokeWidth={1} />
        <circle cx={170} cy={185} r={22} stroke={STROKE_DIM} strokeWidth={1} fill="none" />
        <rect x={230} y={165} width={90} height={50} stroke={STROKE_DIM} strokeWidth={1} fill="none" />
        <line x1={120} y1={240} x2={330} y2={240} stroke={STROKE_DIM} strokeWidth={1} />
        <line x1={120} y1={258} x2={290} y2={258} stroke={STROKE_DIM} strokeWidth={1} />
      </g>

      {/* Vertical compare divider */}
      <line x1={400} y1={30} x2={400} y2={330} stroke={STROKE} strokeWidth={1} strokeDasharray="3 4" />
      <g transform="translate(400, 180)">
        <circle r={14} fill={PANEL_BG} stroke={STROKE} strokeWidth={1} />
        <path d="M -5 -3 L -8 0 L -5 3" stroke={STROKE} strokeWidth={1} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M  5 -3 L  8 0 L  5 3" stroke={STROKE} strokeWidth={1} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Right frame v07 */}
      <g>
        <rect x={420} y={50} width={310} height={260} rx={6} fill="none" stroke={STROKE} strokeWidth={1} />
        <text x={440} y={80} fontSize={11} letterSpacing={2} fill="rgba(255,255,255,0.95)">v07</text>
        <rect x={450} y={110} width={250} height={170} rx={2} fill="none" stroke={STROKE} strokeWidth={1} />
        <circle cx={540} cy={195} r={28} stroke={STROKE} strokeWidth={1} fill="none" />
        <rect x={610} y={170} width={80} height={50} stroke={STROKE} strokeWidth={1} fill="none" />
        <line x1={470} y1={250} x2={680} y2={250} stroke={STROKE} strokeWidth={1} />
        <line x1={470} y1={270} x2={620} y2={270} stroke={STROKE_DIM} strokeWidth={1} />
      </g>
    </svg>
  );
}

function AnywhereVisual() {
  return (
    <svg viewBox="0 0 800 360" className="h-full w-full" aria-hidden>
      {/* Browser window */}
      <g>
        <rect x={70} y={70} width={280} height={220} rx={8} fill="none" stroke={STROKE} strokeWidth={1} />
        <line x1={70} y1={102} x2={350} y2={102} stroke={STROKE_DIM} strokeWidth={1} />
        <circle cx={86} cy={86} r={3} fill={STROKE_DIM} />
        <circle cx={96} cy={86} r={3} fill={STROKE_DIM} />
        <circle cx={106} cy={86} r={3} fill={STROKE_DIM} />
        <rect x={130} y={78} width={210} height={16} rx={8} fill="none" stroke={STROKE_DIM} strokeWidth={1} />
        <line x1={90} y1={130} x2={330} y2={130} stroke={STROKE_DIM} strokeWidth={1} />
        <line x1={90} y1={150} x2={290} y2={150} stroke={STROKE_DIM} strokeWidth={1} />
        <line x1={90} y1={170} x2={310} y2={170} stroke={STROKE_DIM} strokeWidth={1} />
        <rect x={90} y={195} width={240} height={70} rx={3} fill="none" stroke={STROKE_DIM} strokeWidth={1} />
        <text x={210} y={310} textAnchor="middle" fontSize={10} letterSpacing={3} fill="rgba(255,255,255,0.6)">
          WEB
        </text>
      </g>

      {/* Sync band */}
      <line x1={350} y1={180} x2={450} y2={180} stroke={STROKE} strokeWidth={1} strokeDasharray="4 4" />
      <g transform="translate(400, 180)">
        <circle r={16} fill={PANEL_BG} stroke={STROKE} strokeWidth={1} />
        <path d="M -6 -1 A 6 6 0 1 1 -2 -6" fill="none" stroke={STROKE} strokeWidth={1} strokeLinecap="round" />
        <path d="M -2 -8 L -2 -4 L -6 -4" fill="none" stroke={STROKE} strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" />
        <path d="M 6 1 A 6 6 0 1 1 2 6" fill="none" stroke={STROKE} strokeWidth={1} strokeLinecap="round" />
        <path d="M 2 8 L 2 4 L 6 4" fill="none" stroke={STROKE} strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Desktop window */}
      <g>
        <rect x={450} y={70} width={280} height={220} rx={8} fill="none" stroke={STROKE} strokeWidth={1} />
        <line x1={450} y1={102} x2={730} y2={102} stroke={STROKE_DIM} strokeWidth={1} />
        <circle cx={466} cy={86} r={3} fill={STROKE_DIM} />
        <circle cx={476} cy={86} r={3} fill={STROKE_DIM} />
        <circle cx={486} cy={86} r={3} fill={STROKE_DIM} />
        <line x1={470} y1={130} x2={710} y2={130} stroke={STROKE_DIM} strokeWidth={1} />
        <line x1={470} y1={150} x2={680} y2={150} stroke={STROKE_DIM} strokeWidth={1} />
        <line x1={470} y1={170} x2={690} y2={170} stroke={STROKE_DIM} strokeWidth={1} />
        <rect x={470} y={195} width={240} height={70} rx={3} fill="none" stroke={STROKE_DIM} strokeWidth={1} />
        <text x={590} y={310} textAnchor="middle" fontSize={10} letterSpacing={3} fill="rgba(255,255,255,0.6)">
          DESKTOP
        </text>
      </g>
    </svg>
  );
}

function Visual({ kind }: { kind: HighlightKind }) {
  switch (kind) {
    case "capture":
      return <CaptureVisual />;
    case "restore":
      return <RestoreVisual />;
    case "branch":
      return <BranchVisual />;
    case "compare":
      return <CompareVisual />;
    case "anywhere":
      return <AnywhereVisual />;
  }
}

export function LandingHighlights() {
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const tickRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(m.matches);
    const onChange = () => setReduceMotion(m.matches);
    m.addEventListener("change", onChange);
    return () => m.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!playing || reduceMotion) {
      if (tickRef.current !== null) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
      return;
    }
    tickRef.current = window.setInterval(() => {
      setIdx((i) => (i + 1) % HIGHLIGHTS.length);
    }, CYCLE_MS);
    return () => {
      if (tickRef.current !== null) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
    };
  }, [playing, reduceMotion]);

  return (
    <section
      className="esi-landing__highlights esi-landing__band-pop"
      aria-labelledby="highlights-title"
    >
      <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
        <h2 id="highlights-title" className="esi-landing__highlights-title">
          Get the highlights.
        </h2>

        <div className="esi-landing__highlights-stage">
          {HIGHLIGHTS.map((h, i) => (
            <article
              key={h.id}
              aria-hidden={i !== idx}
              className={`esi-landing__highlights-panel ${i === idx ? "is-active" : ""}`}
            >
              <p className="esi-landing__highlights-line">{h.headline}</p>
              <div className="esi-landing__highlights-visual">
                <Visual kind={h.id} />
              </div>
              <p className="esi-landing__highlights-fine">{h.fine}</p>
            </article>
          ))}
        </div>

        <div className="esi-landing__highlights-controls">
          <ul className="esi-landing__highlights-dots" role="tablist">
            {HIGHLIGHTS.map((h, i) => (
              <li key={h.id}>
                <button
                  type="button"
                  role="tab"
                  aria-label={`Show highlight ${i + 1}`}
                  aria-selected={i === idx}
                  onClick={() => setIdx(i)}
                  className={`esi-landing__highlights-dot ${i === idx ? "is-active" : ""}`}
                />
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause highlights" : "Play highlights"}
            className="esi-landing__highlights-toggle"
          >
            {playing ? (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden>
                <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
                <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" aria-hidden>
                <path d="M7 5 L 19 12 L 7 19 Z" fill="currentColor" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
