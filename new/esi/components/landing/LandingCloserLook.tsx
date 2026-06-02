"use client";

import { useState, type ReactElement } from "react";

/**
 * Landing — "Look closer."
 *
 * Apple's "Take a closer look." pattern, in monochrome, with Esi's actual
 * product UI inside the window. Click a chip → the canvas in the window
 * swaps to a tiny scene of that feature in motion.
 *
 * Six chips · six scenes:
 *  1. Capture       auto-save toast + timeline tick growing in
 *  2. Time machine  the dial scrubs · the canvas crossfades through versions
 *  3. Branch        a single trunk forks into two parallel branches
 *  4. Compare       split-screen of v05 next to v08, diff dots between them
 *  5. Restore       cursor lands on a tick · canvas snaps to that version
 *  6. Anywhere      desktop window + browser window, same project, sync arc
 *
 * Click-driven. No auto-advance. Everything is monochrome SVG.
 */

const STROKE = "rgba(255,255,255,0.7)";
const STROKE_DIM = "rgba(255,255,255,0.42)";
const STROKE_FAINT = "rgba(255,255,255,0.18)";
const FILL_DIM = "rgba(255,255,255,0.06)";

type ChipId =
  | "capture"
  | "machine"
  | "branch"
  | "compare"
  | "restore"
  | "anywhere";

type Chip = {
  id: ChipId;
  label: string;
  /** One short line shown above the canvas in the window's "status" line. */
  caption: string;
};

const CHIPS: Chip[] = [
  { id: "capture",  label: "Capture",      caption: "Every save becomes a moment." },
  { id: "machine",  label: "Time machine", caption: "Scrub through every version." },
  { id: "branch",   label: "Branch",       caption: "Try the bold one. Keep the safe one." },
  { id: "compare",  label: "Compare",      caption: "See what changed. And what didn't." },
  { id: "restore",  label: "Restore",      caption: "One click. You're there." },
  { id: "anywhere", label: "Anywhere",     caption: "Web. Desktop. Same project." },
];

/* ─── Scenes ──────────────────────────────────────────────────────────── */
/* Each scene is the body of the simulated Esi window: viewBox 600x340.    */
/* Animations are CSS-driven via classes defined in globals.css.           */

function CaptureScene() {
  return (
    <svg viewBox="0 0 600 340" className="h-full w-full" aria-hidden>
      {/* Canvas surface */}
      <rect x="32" y="28" width="536" height="226" rx="10" fill={FILL_DIM} stroke={STROKE_FAINT} />

      {/* Artifact — refined car silhouette, sits in the canvas */}
      <g transform="translate(180, 110)">
        <path d="M 0 84 C 0 64, 18 56, 36 56 C 48 56, 60 32, 86 22 C 114 12, 154 12, 178 32 C 192 42, 206 56, 220 60 L 220 84 Z"
              fill="rgba(255,255,255,0.06)" stroke={STROKE} strokeWidth="1.4" />
        <path d="M 50 70 C 80 36, 152 36, 178 70 Z" fill="rgba(20,22,28,0.6)" stroke={STROKE_DIM} strokeWidth="1" />
        <circle cx="48" cy="86" r="13" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="1.2" />
        <circle cx="48" cy="86" r="5" fill="none" stroke={STROKE_DIM} strokeWidth="1" />
        <circle cx="178" cy="86" r="13" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="1.2" />
        <circle cx="178" cy="86" r="5" fill="none" stroke={STROKE_DIM} strokeWidth="1" />
      </g>

      {/* "Saved" toast in top-right, pulses on entry */}
      <g className="esi-cl-toast" transform="translate(412, 46)">
        <rect width="138" height="30" rx="15" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.55)" />
        <circle cx="14" cy="15" r="4" fill="rgba(255,255,255,0.95)" className="esi-cl-pulse" />
        <text x="26" y="20" fontSize="10" letterSpacing="2" fill="rgba(255,255,255,0.95)">SAVED · v04</text>
      </g>

      {/* Timeline at bottom — last tick pulses + grows in */}
      <g transform="translate(40, 286)">
        <line x1="0" y1="14" x2="520" y2="14" stroke="rgba(255,255,255,0.18)" />
        {Array.from({ length: 12 }, (_, i) => {
          const isLatest = i === 11;
          return (
            <circle
              key={i}
              cx={i * 47 + 14}
              cy="14"
              r={isLatest ? 4.5 : 2.5}
              fill={isLatest ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.5)"}
              className={isLatest ? "esi-cl-pulse esi-cl-grow" : undefined}
            />
          );
        })}
        <text x="0" y="36" fontSize="8.5" letterSpacing="2.5" fill="rgba(255,255,255,0.45)">v01</text>
        <text x="500" y="36" fontSize="8.5" letterSpacing="2.5" fill="rgba(255,255,255,0.85)">v12</text>
      </g>
    </svg>
  );
}

function MachineScene() {
  return (
    <svg viewBox="0 0 600 340" className="h-full w-full" aria-hidden>
      {/* Canvas surface */}
      <rect x="32" y="28" width="536" height="226" rx="10" fill={FILL_DIM} stroke={STROKE_FAINT} />

      {/* Stacked artifacts crossfading — 4 versions at slightly offset positions */}
      <g transform="translate(220, 130)">
        <g className="esi-cl-machine-frame" style={{ animationDelay: "0s" }}>
          {/* v01 — rough sketch */}
          <path d="M 0 80 C 30 40, 100 30, 160 80" stroke="rgba(255,255,255,0.65)" strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <path d="M 10 90 Q 80 50, 160 80" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" fill="none" />
        </g>
        <g className="esi-cl-machine-frame" style={{ animationDelay: "1.6s" }}>
          {/* v05 — boxy massing */}
          <path d="M 6 90 L 6 60 L 36 60 L 50 30 L 124 30 L 138 60 L 168 60 L 168 90 Z" fill="rgba(255,255,255,0.06)" stroke={STROKE} strokeWidth="1.4" />
          <circle cx="36" cy="90" r="9" fill="rgba(20,22,28,0.95)" stroke={STROKE} />
          <circle cx="138" cy="90" r="9" fill="rgba(20,22,28,0.95)" stroke={STROKE} />
        </g>
        <g className="esi-cl-machine-frame" style={{ animationDelay: "3.2s" }}>
          {/* v08 — refined */}
          <path d="M 4 92 C 4 76, 18 70, 32 70 C 42 70, 52 50, 72 42 C 96 34, 132 34, 150 50 C 162 58, 170 70, 178 74 L 178 92 Z" fill="rgba(255,255,255,0.06)" stroke={STROKE} strokeWidth="1.4" />
          <path d="M 38 64 C 60 42, 124 42, 148 64 Z" fill="rgba(20,22,28,0.6)" stroke={STROKE_DIM} />
          <circle cx="34" cy="92" r="10" fill="rgba(20,22,28,0.95)" stroke={STROKE} />
          <circle cx="150" cy="92" r="10" fill="rgba(20,22,28,0.95)" stroke={STROKE} />
        </g>
        <g className="esi-cl-machine-frame" style={{ animationDelay: "4.8s" }}>
          {/* v12 — final, in motion */}
          <line x1="-30" y1="50" x2="0" y2="50" stroke="rgba(255,255,255,0.4)" strokeWidth="1" />
          <line x1="-30" y1="70" x2="0" y2="70" stroke="rgba(255,255,255,0.55)" strokeWidth="1" />
          <line x1="-30" y1="86" x2="0" y2="86" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
          <path d="M 4 92 C 4 76, 18 70, 32 70 C 42 70, 52 50, 72 42 C 96 34, 132 34, 150 50 C 162 58, 170 70, 178 74 L 178 92 Z" fill="rgba(255,255,255,0.08)" stroke={STROKE} strokeWidth="1.4" />
          <circle cx="34" cy="92" r="10" fill="rgba(20,22,28,0.95)" stroke={STROKE} />
          <circle cx="34" cy="92" r="6" fill="none" stroke={STROKE_DIM} strokeDasharray="2 2" />
          <circle cx="150" cy="92" r="10" fill="rgba(20,22,28,0.95)" stroke={STROKE} />
          <circle cx="150" cy="92" r="6" fill="none" stroke={STROKE_DIM} strokeDasharray="2 2" />
          <circle cx="180" cy="74" r="3" fill="rgba(255,255,255,0.95)" />
        </g>
      </g>

      {/* Mini chronograph dial bottom-right of the canvas, sweeps */}
      <g transform="translate(490, 200)">
        <circle r="34" fill="none" stroke="rgba(255,255,255,0.28)" />
        <circle r="28" fill="none" stroke="rgba(255,255,255,0.18)" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
          return (
            <line
              key={i}
              x1={Math.cos(a) * 30}
              y1={Math.sin(a) * 30}
              x2={Math.cos(a) * 34}
              y2={Math.sin(a) * 34}
              stroke="rgba(255,255,255,0.45)"
              strokeWidth={i % 3 === 0 ? 1.3 : 0.8}
            />
          );
        })}
        <line x1="0" y1="0" x2="0" y2="-26" stroke="rgba(255,255,255,0.95)" strokeWidth="1.4" strokeLinecap="round" className="esi-cl-machine-hand" />
        <circle r="2.5" fill="rgba(255,255,255,0.95)" />
      </g>

      {/* Bottom timeline — ticks with the active one moving */}
      <g transform="translate(40, 286)">
        <line x1="0" y1="14" x2="520" y2="14" stroke="rgba(255,255,255,0.18)" />
        {Array.from({ length: 12 }, (_, i) => (
          <circle key={i} cx={i * 47 + 14} cy="14" r="2.5" fill="rgba(255,255,255,0.45)" />
        ))}
        <circle cy="14" r="5" fill="rgba(255,255,255,0.95)" className="esi-cl-machine-cursor" />
      </g>
    </svg>
  );
}

function BranchScene() {
  return (
    <svg viewBox="0 0 600 340" className="h-full w-full" aria-hidden>
      {/* Canvas surface */}
      <rect x="32" y="28" width="536" height="226" rx="10" fill={FILL_DIM} stroke={STROKE_FAINT} />

      {/* Branch graph */}
      <g transform="translate(60, 142)">
        {/* main trunk */}
        <line x1="0" y1="0" x2="180" y2="0" stroke="rgba(255,255,255,0.55)" strokeWidth="1.4" strokeLinecap="round" />
        {[0, 60, 120, 180].map((x, i) => (
          <circle key={i} cx={x} cy="0" r="4" fill="rgba(255,255,255,0.85)" />
        ))}

        {/* fork point */}
        <path d="M 180 0 C 240 0, 260 -50, 320 -50" stroke="rgba(255,255,255,0.85)" strokeWidth="1.4" fill="none" strokeLinecap="round" className="esi-cl-branch-up" />
        <path d="M 180 0 C 240 0, 260 50, 320 50" stroke="rgba(255,255,255,0.55)" strokeWidth="1.4" fill="none" strokeLinecap="round" className="esi-cl-branch-down" />

        {/* upper branch nodes (the bold idea) */}
        <circle cx="320" cy="-50" r="5" fill="rgba(255,255,255,0.95)" />
        <line x1="320" y1="-50" x2="420" y2="-50" stroke="rgba(255,255,255,0.85)" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="380" cy="-50" r="4" fill="rgba(255,255,255,0.85)" />
        <circle cx="420" cy="-50" r="5" fill="rgba(255,255,255,0.95)" />
        <text x="426" y="-46" fontSize="10" letterSpacing="2" fill="rgba(255,255,255,0.95)">explore-a</text>

        {/* lower branch nodes (the safe one) */}
        <circle cx="320" cy="50" r="5" fill="rgba(255,255,255,0.7)" />
        <line x1="320" y1="50" x2="420" y2="50" stroke="rgba(255,255,255,0.55)" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="380" cy="50" r="4" fill="rgba(255,255,255,0.7)" />
        <circle cx="420" cy="50" r="5" fill="rgba(255,255,255,0.7)" />
        <text x="426" y="54" fontSize="10" letterSpacing="2" fill="rgba(255,255,255,0.7)">main</text>

        {/* "branched" pill at fork */}
        <g transform="translate(168, -90)" className="esi-cl-toast">
          <rect width="116" height="26" rx="13" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.55)" />
          <text x="14" y="17" fontSize="10" letterSpacing="2" fill="rgba(255,255,255,0.95)">⌥ BRANCHED</text>
        </g>
      </g>

      {/* Status row at bottom */}
      <g transform="translate(40, 286)">
        <line x1="0" y1="14" x2="520" y2="14" stroke="rgba(255,255,255,0.18)" />
        <text x="0" y="36" fontSize="8.5" letterSpacing="2.5" fill="rgba(255,255,255,0.55)">2 BRANCHES · LIVE</text>
      </g>
    </svg>
  );
}

function CompareScene() {
  return (
    <svg viewBox="0 0 600 340" className="h-full w-full" aria-hidden>
      {/* Canvas surface */}
      <rect x="32" y="28" width="536" height="226" rx="10" fill={FILL_DIM} stroke={STROKE_FAINT} />

      {/* Center divider */}
      <line x1="300" y1="40" x2="300" y2="244" stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" strokeDasharray="3 4" />

      {/* Left side — v05 (rough) */}
      <g transform="translate(78, 120)">
        <text x="0" y="-30" fontSize="9" letterSpacing="3" fill="rgba(255,255,255,0.55)">v05</text>
        <path d="M 6 90 L 6 60 L 36 60 L 50 30 L 124 30 L 138 60 L 168 60 L 168 90 Z" fill="rgba(255,255,255,0.04)" stroke={STROKE} strokeWidth="1.3" />
        <rect x="56" y="38" width="76" height="22" fill="none" stroke={STROKE_DIM} strokeWidth="1" />
        <circle cx="36" cy="90" r="10" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="1.2" />
        <circle cx="138" cy="90" r="10" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="1.2" />
      </g>

      {/* Right side — v08 (refined) */}
      <g transform="translate(330, 120)">
        <text x="0" y="-30" fontSize="9" letterSpacing="3" fill="rgba(255,255,255,0.95)">v08</text>
        <path d="M 4 92 C 4 76, 18 70, 32 70 C 42 70, 52 50, 72 42 C 96 34, 132 34, 150 50 C 162 58, 170 70, 178 74 L 178 92 Z" fill="rgba(255,255,255,0.08)" stroke={STROKE} strokeWidth="1.4" />
        <path d="M 38 64 C 60 42, 124 42, 148 64 Z" fill="rgba(20,22,28,0.6)" stroke={STROKE_DIM} strokeWidth="1" />
        <circle cx="34" cy="92" r="11" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="1.2" />
        <circle cx="34" cy="92" r="4" fill="none" stroke={STROKE_DIM} strokeWidth="1" />
        <circle cx="150" cy="92" r="11" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="1.2" />
        <circle cx="150" cy="92" r="4" fill="none" stroke={STROKE_DIM} strokeWidth="1" />
      </g>

      {/* Diff dots between, fading in */}
      <g transform="translate(296, 0)" className="esi-cl-compare-diffs">
        {[100, 140, 180, 220].map((y, i) => (
          <circle key={i} cx="4" cy={y} r="3.5" fill="rgba(255,255,255,0.85)" />
        ))}
      </g>

      {/* Diff label pill at top */}
      <g transform="translate(244, 46)" className="esi-cl-toast">
        <rect width="116" height="28" rx="14" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.55)" />
        <text x="16" y="18" fontSize="10" letterSpacing="2" fill="rgba(255,255,255,0.95)">14 CHANGES</text>
      </g>

      <g transform="translate(40, 286)">
        <line x1="0" y1="14" x2="520" y2="14" stroke="rgba(255,255,255,0.18)" />
        <text x="0" y="36" fontSize="8.5" letterSpacing="2.5" fill="rgba(255,255,255,0.55)">DIFF · v05 ◇ v08</text>
      </g>
    </svg>
  );
}

function RestoreScene() {
  return (
    <svg viewBox="0 0 600 340" className="h-full w-full" aria-hidden>
      {/* Canvas surface */}
      <rect x="32" y="28" width="536" height="226" rx="10" fill={FILL_DIM} stroke={STROKE_FAINT} />

      {/* Canvas content morphs from v08 (refined) → v03 (early) on restore */}
      <g transform="translate(180, 120)">
        <g className="esi-cl-restore-out">
          {/* v08 refined */}
          <path d="M 4 92 C 4 76, 18 70, 32 70 C 42 70, 52 50, 72 42 C 96 34, 132 34, 150 50 C 162 58, 170 70, 178 74 L 178 92 Z" fill="rgba(255,255,255,0.06)" stroke={STROKE} strokeWidth="1.4" />
          <path d="M 38 64 C 60 42, 124 42, 148 64 Z" fill="rgba(20,22,28,0.6)" stroke={STROKE_DIM} strokeWidth="1" />
          <circle cx="34" cy="92" r="12" fill="rgba(20,22,28,0.95)" stroke={STROKE} />
          <circle cx="150" cy="92" r="12" fill="rgba(20,22,28,0.95)" stroke={STROKE} />
        </g>
        <g className="esi-cl-restore-in">
          {/* v03 sketchier earlier state */}
          <path d="M 0 88 C 36 28, 144 28, 180 88" stroke={STROKE} strokeWidth="1.4" fill="none" strokeLinecap="round" />
          <path d="M 24 92 Q 90 60, 156 92" stroke="rgba(255,255,255,0.45)" strokeWidth="1.2" fill="none" />
          <circle cx="40" cy="92" r="9" fill="none" stroke={STROKE} />
          <circle cx="140" cy="92" r="9" fill="none" stroke={STROKE} />
        </g>
      </g>

      {/* Restored toast */}
      <g className="esi-cl-toast" transform="translate(396, 46)">
        <rect width="156" height="30" rx="15" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.55)" />
        <text x="14" y="20" fontSize="10" letterSpacing="2" fill="rgba(255,255,255,0.95)">↺ RESTORED · v03</text>
      </g>

      {/* Timeline with cursor landing on v03 */}
      <g transform="translate(40, 286)">
        <line x1="0" y1="14" x2="520" y2="14" stroke="rgba(255,255,255,0.18)" />
        {Array.from({ length: 12 }, (_, i) => {
          const isTarget = i === 2;
          return (
            <circle
              key={i}
              cx={i * 47 + 14}
              cy="14"
              r={isTarget ? 5 : 2.5}
              fill={isTarget ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.45)"}
            />
          );
        })}
        {/* Cursor sliding to v03 */}
        <g className="esi-cl-cursor" transform="translate(108, -8)">
          <path d="M 0 0 L 14 11 L 8 11 L 11 18 L 7 19 L 5 12 L 0 13 Z"
                fill="rgba(255,255,255,0.95)" stroke="rgba(20,22,28,1)" strokeWidth="0.8" strokeLinejoin="round" />
        </g>
      </g>
    </svg>
  );
}

function AnywhereScene() {
  return (
    <svg viewBox="0 0 600 340" className="h-full w-full" aria-hidden>
      {/* Canvas surface */}
      <rect x="32" y="28" width="536" height="226" rx="10" fill={FILL_DIM} stroke={STROKE_FAINT} />

      {/* Desktop window (top-left) */}
      <g transform="translate(58, 60)">
        <rect width="220" height="140" rx="8" fill="rgba(255,255,255,0.04)" stroke={STROKE} strokeWidth="1.2" />
        <line x1="0" y1="20" x2="220" y2="20" stroke={STROKE_FAINT} />
        <circle cx="10" cy="10" r="2.5" fill={STROKE_DIM} />
        <circle cx="20" cy="10" r="2.5" fill={STROKE_DIM} />
        <circle cx="30" cy="10" r="2.5" fill={STROKE_DIM} />
        <text x="60" y="14" fontSize="8" letterSpacing="2" fill="rgba(255,255,255,0.7)">ESI · DESKTOP</text>
        {/* Mini canvas inside */}
        <g transform="translate(48, 60)">
          <path d="M 4 50 C 4 38, 14 32, 26 32 C 34 32, 42 18, 58 12 C 78 6, 102 6, 116 18 C 124 24, 134 32, 142 36 L 142 50 Z" fill="rgba(255,255,255,0.06)" stroke={STROKE} strokeWidth="1" />
          <circle cx="28" cy="50" r="6" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="0.9" />
          <circle cx="118" cy="50" r="6" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="0.9" />
        </g>
      </g>

      {/* Browser window (bottom-right) */}
      <g transform="translate(322, 100)">
        <rect width="220" height="140" rx="8" fill="rgba(255,255,255,0.04)" stroke={STROKE} strokeWidth="1.2" />
        <line x1="0" y1="20" x2="220" y2="20" stroke={STROKE_FAINT} />
        <rect x="44" y="5" width="160" height="10" rx="5" fill="none" stroke={STROKE_DIM} />
        <text x="48" y="13" fontSize="7" letterSpacing="1.5" fill="rgba(255,255,255,0.7)">esi.app/aurora</text>
        <circle cx="10" cy="10" r="2.5" fill={STROKE_DIM} />
        <circle cx="20" cy="10" r="2.5" fill={STROKE_DIM} />
        <circle cx="30" cy="10" r="2.5" fill={STROKE_DIM} />
        {/* Same artifact */}
        <g transform="translate(48, 60)">
          <path d="M 4 50 C 4 38, 14 32, 26 32 C 34 32, 42 18, 58 12 C 78 6, 102 6, 116 18 C 124 24, 134 32, 142 36 L 142 50 Z" fill="rgba(255,255,255,0.06)" stroke={STROKE} strokeWidth="1" />
          <circle cx="28" cy="50" r="6" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="0.9" />
          <circle cx="118" cy="50" r="6" fill="rgba(20,22,28,0.95)" stroke={STROKE} strokeWidth="0.9" />
        </g>
      </g>

      {/* Sync arc connecting them */}
      <path d="M 278 130 C 320 60, 320 60, 322 100" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" fill="none" strokeDasharray="4 4" className="esi-cl-sync" />
      <g transform="translate(290, 78)" className="esi-cl-toast">
        <rect width="92" height="26" rx="13" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.55)" />
        <text x="14" y="17" fontSize="10" letterSpacing="2" fill="rgba(255,255,255,0.95)">⇄ IN SYNC</text>
      </g>

      <g transform="translate(40, 286)">
        <line x1="0" y1="14" x2="520" y2="14" stroke="rgba(255,255,255,0.18)" />
        <text x="0" y="36" fontSize="8.5" letterSpacing="2.5" fill="rgba(255,255,255,0.55)">PAIRED · 2 DEVICES</text>
      </g>
    </svg>
  );
}

const SCENE: Record<ChipId, () => ReactElement> = {
  capture: CaptureScene,
  machine: MachineScene,
  branch: BranchScene,
  compare: CompareScene,
  restore: RestoreScene,
  anywhere: AnywhereScene,
};

/* ─── Component ───────────────────────────────────────────────────────── */

export function LandingCloserLook() {
  const [active, setActive] = useState<ChipId>("capture");
  const ActiveScene = SCENE[active];
  const activeChip = CHIPS.find((c) => c.id === active)!;

  return (
    <section className="esi-landing__closer" id="closer">
      <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
        <h2 className="esi-landing__closer-title">Look closer.</h2>

        <div className="esi-landing__closer-frame">
          {/* Chip rail */}
          <ul className="esi-landing__closer-chips" role="tablist" aria-label="Esi features">
            {CHIPS.map((chip) => {
              const isActive = chip.id === active;
              return (
                <li key={chip.id}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls="closer-stage"
                    onClick={() => setActive(chip.id)}
                    className={`esi-landing__closer-chip ${isActive ? "is-active" : ""}`}
                  >
                    <span className="esi-landing__closer-chip-icon" aria-hidden>
                      {isActive ? (
                        <svg viewBox="0 0 12 12" className="h-3 w-3">
                          <circle cx="6" cy="6" r="3" fill="currentColor" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 12 12" className="h-3 w-3">
                          <line x1="2" y1="6" x2="10" y2="6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                          <line x1="6" y1="2" x2="6" y2="10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                        </svg>
                      )}
                    </span>
                    <span>{chip.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          {/* The simulated Esi window — content swaps on click */}
          <div className="esi-landing__closer-stage" id="closer-stage" role="tabpanel">
            <div className="esi-landing__closer-window">
              <div className="esi-landing__closer-titlebar">
                <span className="esi-landing__closer-traffic" aria-hidden>
                  <span /><span /><span />
                </span>
                <span className="esi-landing__closer-title-label">
                  <span className="esi-landing__closer-title-mono">[esi]</span>
                  <span className="esi-landing__closer-title-sep" aria-hidden>·</span>
                  <span className="esi-landing__closer-title-name">project-aurora</span>
                </span>
                <span className="esi-landing__closer-caption">{activeChip.caption}</span>
              </div>
              <div className="esi-landing__closer-canvas" key={active}>
                <ActiveScene />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
