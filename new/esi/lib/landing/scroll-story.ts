/** Scroll story one idea per viewport. Hard focus, no muddy overlap. */

export type ScrollStoryBeat = {
  id: string;
  tag: string;
  title: string;
  line: string;
  weight: number;
};

export const SCROLL_STORY_BEATS: readonly ScrollStoryBeat[] = [
  {
    id: "meet",
    tag: "01 · MEET DOUD",
    title: "Doud's got you.",
    line: "You make the thing. Doud remembers how you got there.",
    weight: 1.2,
  },
  {
    id: "tools",
    tag: "02 · YOUR TOOLS",
    title: "Work like you always do.",
    line: "Keep working in the software you already know. Doud stays with the work as it moves across the tools you use to create.",
    weight: 1.2,
  },
  {
    id: "remember",
    tag: "03 · REMEMBER",
    title: "Just keep making.",
    line: "Move it. Delete it. Rebuild it. Change your mind. Doud remembers the moments worth coming back to.",
    weight: 1.2,
  },
  {
    id: "changes",
    tag: "04 · CHANGES",
    title: "Know what changed.",
    line: "See what was added, removed, moved, or modified, without searching through old files.",
    weight: 1.2,
  },
  {
    id: "back",
    tag: "05 · GO BACK",
    title: "Changed your mind? Go back.",
    line: "Return to an earlier point without rebuilding what you already made.",
    weight: 1.2,
  },
  {
    id: "again",
    tag: "06 · TRY AGAIN",
    title: "Try another way.",
    line: "Take an earlier idea somewhere new without losing where you are now.",
    weight: 1.2,
  },
  {
    id: "going",
    tag: "07 · KEEP GOING",
    title: "Nothing gets left behind.",
    line: "Your past stays there as your work keeps moving forward.",
    weight: 1.2,
  },
  {
    id: "pickup",
    tag: "08 · PICK IT BACK UP",
    title: "Come back like you never left.",
    line: "Yesterday, last week, six months ago. Keeps the thread of how your work became what it is.",
    weight: 1.2,
  },
  {
    id: "dou",
    tag: "09 · DO U",
    title: "You create. Doud remembers.",
    line: "Go fast. Get messy. Change your mind. Try things.",
    weight: 1.2,
  },
] as const;

/** Beat scroll length only use SCROLL_STORY_TOTAL_VH from hero-handoff for full section. */
export const SCROLL_STORY_BEATS_ONLY_VH = SCROLL_STORY_BEATS.reduce((s, b) => s + b.weight, 0) * 100;

/** @deprecated Use SCROLL_STORY_TOTAL_VH from hero-handoff (includes hero bridge). */
export const SCROLL_STORY_TOTAL_VH = SCROLL_STORY_BEATS_ONLY_VH;

/** Chronicle rail layout connection segment, then version marks during sketch. */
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
  "meet",
  "tools",
  "remember",
  "changes",
  "back",
  "again",
  "going",
  "pickup",
  "dou",
] as const;

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(x: number): number {
  return 1 - (1 - clamp01(x)) ** 3;
}

/** Peaked envelope one beat dominates; neighbours stay dim */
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

  if (beatId === "versions") {
    const phase = versionsSketchPhase(localT);
    const versionProgress = phase / 5;
    return {
      mode: "create",
      fill: cad + (lastVersionPos - cad) * versionProgress,
      link: 1,
      cadActive: 1,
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

/** Scroll versions beat jump back through saved 2D checkpoints (phase 5 → 0). */
export function versionsSketchPhase(localT: number): number {
  if (localT < 0.1) return 5;
  if (localT < 0.28) return 4;
  if (localT < 0.46) return 3;
  if (localT < 0.64) return 2;
  if (localT < 0.82) return 1;
  return 0;
}

export function versionIdForSketchPhase(phase: number): string {
  const ids = ["v01", "v02", "v03", "v04", "v05"] as const;
  return ids[Math.min(Math.max(phase, 0), 4)] ?? "v05";
}

/** @deprecated 3D removed always 0. */
export function sketchTo3DHandoff(
  _beatId: string,
  _localT: number,
  _sketchPh: number,
  _extrude: number,
): number {
  return 0;
}

/** @deprecated 3D removed always 0. */
export function model3dBuildProgress(
  _beatId: string,
  _localT: number,
  _sketchPh: number,
  _extrude: number,
): number {
  return 0;
}

// Beats after 05 · BUILD (stack, ship, rewind…) planned, not implemented yet.
