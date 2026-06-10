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
    line: "Every save lands here — the spine of your project.",
    weight: 1,
  },
  {
    id: "open",
    tag: "02 · OPEN CAD",
    title: "Open your CAD.",
    line: "One click. A blank workspace blooms on the grid.",
    weight: 1.05,
  },
  {
    id: "sync",
    tag: "03 · CONNECT",
    title: "CAD meets Esi.",
    line: "A single thread ties your native tools to the Chronicle.",
    weight: 1,
  },
  {
    id: "sketch",
    tag: "04 · SKETCH",
    title: "Lines become a car.",
    line: "Ground line. Profile. Glass. Wheels — still flat 2D.",
    weight: 1.5,
  },
  {
    id: "model3d",
    tag: "05 · BUILD 3D",
    title: "Profile becomes solid.",
    line: "From the finished sketch — each region extrudes into depth and attaches as a real 3D part.",
    weight: 5.2,
  },
  {
    id: "stack",
    tag: "06 · STACK",
    title: "Every save stacks.",
    line: "v01, v02, v03 — the rail fills as you work.",
    weight: 1,
  },
  {
    id: "evolve",
    tag: "07 · SAVE",
    title: "Esi captures it.",
    line: "One commit — frozen on the spindle.",
    weight: 1,
  },
  {
    id: "together",
    tag: "08 · TOGETHER",
    title: "Same clock. Two lanes.",
    line: "Teammates thread in without breaking your line.",
    weight: 1,
  },
  {
    id: "ship",
    tag: "09 · SHIP",
    title: "You ship v12.",
    line: "The timeline moves forward — recorded forever.",
    weight: 0.9,
  },
  {
    id: "client",
    tag: "10 · CLIENT",
    title: "They pivot.",
    line: "“Prefer v06 — it reads better than what you shipped.”",
    weight: 0.95,
  },
  {
    id: "rewind",
    tag: "11 · REWIND",
    title: "Scrub backward.",
    line: "Nothing is lost. The rail remembers every version.",
    weight: 1,
  },
  {
    id: "choose",
    tag: "12 · YOUR CALL",
    title: "Restart or stay.",
    line: "Anchor at v06. Or keep v12 and branch later.",
    weight: 1.1,
  },
] as const;

export const SCROLL_STORY_TOTAL_VH = SCROLL_STORY_BEATS.reduce((s, b) => s + b.weight, 0) * 100;

export const SCROLL_STORY_MARKS = [
  { id: "v01", pos: 0.06 },
  { id: "v03", pos: 0.24 },
  { id: "v06", pos: 0.44 },
  { id: "v08", pos: 0.6 },
  { id: "v12", pos: 0.78 },
  { id: "live", pos: 0.94 },
] as const;

export const SCROLL_STORY_LAYER_IDS = [
  "spindle",
  "open",
  "sync",
  "sketch",
  "model3d",
  "stack",
  "evolve",
  "together",
  "ship",
  "client",
  "rewind",
  "choose",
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

export function scrollStoryRailProgress(p: number, beatIndex: number, localT: number): number {
  if (beatIndex >= 10) {
    const rewind = beatIndex === 10 ? 1 - easeOutCubic(localT) * 0.36 : 0.64;
    return clamp01(rewind + (beatIndex > 10 ? easeOutCubic(localT) * 0.08 : 0));
  }
  return clamp01(p * 0.98);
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
  "GREENHOUSE",
  "WHEELS",
  "2D COMPLETE",
] as const;

/** 3D build sub-phase index — synced with BUILD_STEPS in car-features */
export function model3dPhase(localT: number): number {
  const n = 13;
  return Math.min(n - 1, Math.floor(Math.max(0, localT) * n));
}
