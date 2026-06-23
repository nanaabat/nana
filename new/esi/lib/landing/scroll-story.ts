/** Scroll story — one idea per viewport. Hard focus, no muddy overlap. */

export type ScrollStoryBeat = {
  id: string;
  tag: string;
  title: string;
  line: string;
  weight: number;
};

export const SCROLL_STORY_BEATS: readonly ScrollStoryBeat[] = [
  {
    id: "awaken",
    tag: "01 · CHRONICLE",
    title: "Your clock wakes.",
    line: "The time machine spins up. Every moment waits on the dial.",
    weight: 1.25,
  },
  {
    id: "open",
    tag: "02 · OPEN CAD",
    title: "Open your CAD.",
    line: "Hover CAD software. A light grid opens — ready to draw.",
    weight: 1.35,
  },
  {
    id: "sync",
    tag: "03 · CONNECT",
    title: "Connect to the time machine.",
    line: "One thread links your CAD to the Chronicle. Build can begin.",
    weight: 1.25,
  },
  {
    id: "sketch",
    tag: "04 · SKETCH",
    title: "Lines become a car.",
    line: "Ground line. Profile. Glass. Wheels — still flat 2D.",
    weight: 2,
  },
  {
    id: "model3d",
    tag: "05 · BUILD",
    title: "Pull it into depth.",
    line: "The same profile extrudes — wheels, shell, glass — until it's a car.",
    weight: 2.25,
  },
] as const;

/** Beat scroll length only — use SCROLL_STORY_TOTAL_VH from hero-handoff for full section. */
export const SCROLL_STORY_BEATS_ONLY_VH = SCROLL_STORY_BEATS.reduce((s, b) => s + b.weight, 0) * 100;

/** @deprecated Use SCROLL_STORY_TOTAL_VH from hero-handoff (includes hero bridge). */
export const SCROLL_STORY_TOTAL_VH = SCROLL_STORY_BEATS_ONLY_VH;

/** Chronicle rail layout — connection segment, then version marks during sketch. */
export const SCROLL_STORY_RAIL = {
  chronicle: 0.06,
  cad: 0.2,
} as const;

export const SCROLL_STORY_VERSION_MARKS = [
  { id: "v01", label: "v01", pos: 0.32 },
  { id: "v02", label: "v02", pos: 0.46 },
  { id: "v03", label: "v03", pos: 0.58 },
  { id: "v04", label: "v04", pos: 0.72 },
  { id: "v05", label: "v05", pos: 0.86 },
] as const;

export type ScrollStoryRailMode = "dormant" | "connect" | "create";

export const SCROLL_STORY_LAYER_IDS = [
  "spindle",
  "open",
  "sync",
  "sketch",
  "model3d",
] as const;

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(x: number): number {
  return 1 - (1 - clamp01(x)) ** 3;
}

/** Peaked envelope — one beat dominates; neighbours stay dim */
function beatEnvelope(p: number, start: number, end: number): number {
  const mid = (start + end) / 2;
  const half = (end - start) / 2;
  const t = clamp01(1 - Math.abs(p - mid) / Math.max(half * 0.92, 1e-6));
  return t * t * (3 - 2 * t);
}

export function scrollStoryFrame(progress: number) {
  const p = clamp01(progress);
  const weights = SCROLL_STORY_BEATS.map((b) => b.weight);
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  let beatIndex = SCROLL_STORY_BEATS.length - 1;
  let localT = 1;

  for (let i = 0; i < SCROLL_STORY_BEATS.length; i += 1) {
    const slice = weights[i] / total;
    if (p <= acc + slice || i === SCROLL_STORY_BEATS.length - 1) {
      beatIndex = i;
      localT = clamp01((p - acc) / Math.max(slice, 1e-6));
      break;
    }
    acc += slice;
  }

  const envelopes = SCROLL_STORY_BEATS.map((_, i) => {
    const start = weights.slice(0, i).reduce((a, w) => a + w, 0) / total;
    const end = start + weights[i] / total;
    return beatEnvelope(p, start, end);
  });

  const maxEnv = Math.max(...envelopes, 1e-6);
  const focus = envelopes.map((e) => clamp01(e / maxEnv));

  return { p, beatIndex, localT, envelopes, focus, beat: SCROLL_STORY_BEATS[beatIndex] };
}

export function actOneProgress(beatIndex: number, localT: number): number {
  const weights = SCROLL_STORY_BEATS.map((b) => b.weight);
  const total = weights.reduce((a, b) => a + b, 0);
  let start = 0;
  for (let i = 0; i < beatIndex; i += 1) start += weights[i] / total;
  return clamp01(start + (weights[beatIndex] / total) * localT);
}

/** Normalized 0→1 progress within each act segment (wake · open · connect · draw · extrude). */
export function actOneSegments(act: number) {
  const weights = SCROLL_STORY_BEATS.map((b) => b.weight);
  const total = weights.reduce((a, b) => a + b, 0);
  const [wWake, wOpen, wConnect, wDraw, wExtrude] = weights.map((w) => w / total);
  const bOpen = wWake;
  const bConnect = wWake + wOpen;
  const bDraw = bConnect + wConnect;
  const bExtrude = bDraw + wDraw;

  const seg = (start: number, width: number) =>
    act <= start ? 0 : act >= start + width ? 1 : (act - start) / width;

  return {
    act: clamp01(act),
    wake: seg(0, wWake),
    open: seg(bOpen, wOpen),
    connect: seg(bConnect, wConnect),
    draw: seg(bDraw, wDraw),
    extrude: seg(bExtrude, wExtrude),
  };
}

export function actOneMotion(segments: ReturnType<typeof actOneSegments>) {
  const { wake, open, connect, draw, extrude } = segments;
  return {
    gridOpen: clamp01(smoothstep(0.06, 0.78, open) + connect * 0.22 + draw * 0.5 + extrude * 0.35),
    dialShrink: smoothstep(0.05, 0.92, connect + draw * 0.4 + extrude * 0.75),
    tile: smoothstep(0.04, 0.52, open) * (1 - smoothstep(0.32, 0.72, connect)),
    link: smoothstep(0.02, 0.94, connect) * (1 - smoothstep(0.08, 0.28, extrude)),
    wakeGlow: wake * (1 - smoothstep(0.45, 0.98, wake)) * 0.48,
    online: smoothstep(0.55, 0.9, wake) * (1 - smoothstep(0.06, 0.32, open)),
    cursor: smoothstep(0.08, 0.38, open) * (1 - smoothstep(0.52, 0.85, open)),
    sketchReveal: smoothstep(0.02, 0.28, draw),
    extrudeReveal: smoothstep(0.02, 0.22, extrude),
  };
}

export { spindleStoryState } from "@/lib/landing/scroll-story-spindle";

export function scrollStoryRailState(
  beatId: string,
  localT: number,
  sketchPh: number,
): {
  mode: ScrollStoryRailMode;
  fill: number;
  link: number;
  cadActive: number;
  versionsOpacity: number;
} {
  const { chronicle, cad } = SCROLL_STORY_RAIL;
  const lastVersionPos = SCROLL_STORY_VERSION_MARKS[SCROLL_STORY_VERSION_MARKS.length - 1].pos;

  if (beatId === "awaken" || beatId === "open") {
    return {
      mode: "dormant",
      fill: chronicle * 0.45,
      link: 0,
      cadActive: 0,
      versionsOpacity: 0,
    };
  }

  if (beatId === "sync") {
    const link = smoothstep(0.08, 0.88, localT);
    return {
      mode: "connect",
      fill: chronicle + (cad - chronicle) * link,
      link,
      cadActive: link,
      versionsOpacity: 0,
    };
  }

  if (beatId === "sketch") {
    const versionProgress = clamp01((sketchPh + localT * 0.2) / 5);
    return {
      mode: "create",
      fill: cad + (lastVersionPos - cad) * versionProgress,
      link: 1,
      cadActive: 1,
      versionsOpacity: smoothstep(0, 0.14, localT),
    };
  }

  if (beatId === "model3d") {
    const buildProgress = clamp01(localT);
    return {
      mode: "create",
      fill: lastVersionPos + (1 - lastVersionPos) * buildProgress * 0.35,
      link: 1 - smoothstep(0.12, 0.45, localT) * 0.4,
      cadActive: 1 - smoothstep(0.35, 0.75, localT) * 0.35,
      versionsOpacity: 1,
    };
  }

  return {
    mode: "dormant",
    fill: chronicle,
    link: 0,
    cadActive: 0,
    versionsOpacity: 0,
  };
}

/** Sketch sub-phases for step label + draw choreography */
export function sketchPhase(localT: number): number {
  if (localT < 0.14) return 0;
  if (localT < 0.32) return 1;
  if (localT < 0.5) return 2;
  if (localT < 0.66) return 3;
  if (localT < 0.82) return 4;
  return 5;
}

export const SKETCH_PHASE_LABELS = [
  "GROUND LINE",
  "ROOF ARC",
  "BODY CLOSE",
  "GLASS",
  "WHEELS",
  "2D COMPLETE",
] as const;

/** 0→1 crossfade from finished 2D sketch into inline 3D build. */
export function sketchTo3DHandoff(
  beatId: string,
  localT: number,
  sketchPh: number,
  extrude: number,
): number {
  if (extrude > 0.02) return clamp01(extrude * 1.08);
  if (beatId === "sketch" && sketchPh >= 5) return smoothstep(0.62, 0.98, localT);
  return 0;
}

/** Continuous 0→1 progress for CarProfileAssembly. */
export function model3dBuildProgress(
  beatId: string,
  localT: number,
  sketchPh: number,
  extrude: number,
): number {
  if (extrude > 0) return extrude;
  if (beatId === "sketch" && sketchPh >= 5) return smoothstep(0.76, 1, localT) * 0.07;
  return 0;
}

// Beats after 05 · BUILD (stack, ship, rewind…) — planned, not implemented yet.
