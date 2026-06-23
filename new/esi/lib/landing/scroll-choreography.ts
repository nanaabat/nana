import { actOneMotion, actOneSegments, clamp01, smoothstep } from "@/lib/landing/scroll-story";

type Segments = ReturnType<typeof actOneSegments>;
type Motion = ReturnType<typeof actOneMotion>;

/** Sharp burst that peaks inside a segment — for flash / shock moments. */
export function burst(x: number, peakStart: number, peakEnd: number): number {
  const rise = smoothstep(peakStart, (peakStart + peakEnd) / 2, x);
  const fall = 1 - smoothstep((peakStart + peakEnd) / 2, peakEnd, x);
  return clamp01(rise * fall);
}

/** Overshoot settle — tile drop, copy snap. */
export function easeOutBack(x: number): number {
  const t = clamp01(x);
  const c1 = 1.525;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

export type ScrollChoreography = {
  cinema: number;
  handoffPulse: number;
  handoffRing: number;
  handoffGlow: number;
  wakeShock: number;
  scanSweep: number;
  spinBoost: number;
  gridRipple: number;
  tileSpring: number;
  connectThread: number;
  connectFlash: number;
  cameraPush: number;
  vignette: number;
  sketchGlow: number;
};

export function scrollChoreography(input: {
  handoff: number;
  storyProgress: number;
  segments: Segments;
  motion: Motion;
  beatId: string;
  localT: number;
}): ScrollChoreography {
  const { handoff, storyProgress, segments, motion, beatId, localT } = input;
  const { wake, open, connect, draw, extrude } = segments;

  const cinema = clamp01(handoff * 0.22 + storyProgress * 0.78);

  const handoffPulse =
    burst(handoff, 0.22, 0.46) * 0.28 + burst(handoff, 0.58, 0.82) * 0.18;
  const handoffRing =
    smoothstep(0.42, 0.78, handoff) * (1 - smoothstep(0.88, 1, handoff));
  const handoffGlow = smoothstep(0.2, 0.52, handoff) * (1 - smoothstep(0.72, 0.96, handoff));

  const wakeShock = burst(wake, 0.06, 0.28) * 0.55 + burst(wake, 0.38, 0.58) * 0.35;
  const scanSweep = wake * (1 - smoothstep(0.35, 0.75, open));
  const spinBoost = 1 + wake * 2.8 + open * 0.6 + connect * 1.1;

  const gridRipple = smoothstep(0.04, 0.88, open) * (1 - smoothstep(0, 0.08, draw));
  const tileSpring = easeOutBack(smoothstep(0.05, 0.72, open)) * (1 - smoothstep(0.35, 0.8, connect));

  const connectThread = smoothstep(0.04, 0.92, connect);
  const connectFlash = burst(connect, 0.72, 0.92);

  const cameraPush = smoothstep(0.08, 0.95, draw) + smoothstep(0.04, 0.92, extrude) * 0.55;
  const vignette = clamp01(wake * 0.22 + connectFlash * 0.38 + draw * 0.14 + extrude * 0.08);
  const sketchGlow = beatId === "sketch" ? smoothstep(0.05, 0.35, localT) + draw * 0.4 : draw * 0.2;

  return {
    cinema,
    handoffPulse,
    handoffRing,
    handoffGlow,
    wakeShock,
    scanSweep,
    spinBoost,
    gridRipple,
    tileSpring: tileSpring || motion.tile,
    connectThread,
    connectFlash,
    cameraPush,
    vignette,
    sketchGlow,
  };
}

/** Lerp scroll-driven values for buttery motion (visual only — not handoff). */
export function lerpScrollState(prev: SmoothState, next: SmoothState, rate = 0.16): SmoothState {
  const out = { ...prev, handoff: next.handoff };
  for (const key of SMOOTH_KEYS) {
    out[key] = prev[key] + (next[key] - prev[key]) * rate;
  }
  return out;
}

export const SMOOTH_KEYS = [
  "wake",
  "open",
  "connect",
  "draw",
  "handoffPulse",
  "handoffRing",
  "wakeShock",
  "scanSweep",
  "gridRipple",
  "tileSpring",
  "connectThread",
  "connectFlash",
  "cameraPush",
  "vignette",
  "cinema",
] as const;

export type SmoothKey = (typeof SMOOTH_KEYS)[number];
export type SmoothState = Record<SmoothKey, number> & { handoff: number };
