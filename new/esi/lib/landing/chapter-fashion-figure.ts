/** Shared fashion croquis paths for chapter tablet scenes (portrait, centered at cx). */

export type FigurePose = {
  cx: number;
  cy: number;
  scale?: number;
  skirtSpread?: number;
  armOut?: boolean;
};

const SKIN = "#c4956a";
const SKIN_SHADOW = "#9a6f4a";
const HAIR = "#d4b896";
const INK = "#2a2a2a";
const INK_LIGHT = "rgba(42,42,42,0.35)";
const BODICE = "#141414";
const TULLE = "rgba(180,160,200,0.55)";
const TULLE_DEEP = "rgba(140,120,170,0.72)";
const BERET = "#1a1a1a";
const GOLD = "#c9a227";

export function fashionFigurePaths(p: FigurePose) {
  const s = p.scale ?? 1;
  const cx = p.cx;
  const cy = p.cy;
  const spread = (p.skirtSpread ?? 1) * s;

  const head = `M ${cx} ${cy - 58 * s} C ${cx - 22 * s} ${cy - 58 * s} ${cx - 24 * s} ${cy - 32 * s} ${cx} ${cy - 28 * s} C ${cx + 24 * s} ${cy - 32 * s} ${cx + 22 * s} ${cy - 58 * s} ${cx} ${cy - 58 * s}`;
  const neck = `M ${cx - 6 * s} ${cy - 28 * s} L ${cx - 8 * s} ${cy - 8 * s} M ${cx + 6 * s} ${cy - 28 * s} L ${cx + 8 * s} ${cy - 8 * s}`;
  const bodice = `M ${cx - 18 * s} ${cy - 6 * s} L ${cx - 22 * s} ${cy + 42 * s} L ${cx + 22 * s} ${cy + 42 * s} L ${cx + 18 * s} ${cy - 6 * s} Z`;
  const waist = `M ${cx - 22 * s} ${cy + 42 * s} Q ${cx} ${cy + 48 * s} ${cx + 22 * s} ${cy + 42 * s}`;
  const skirtL = `M ${cx - 20 * s} ${cy + 44 * s} Q ${cx - 52 * spread} ${cy + 120 * s} ${cx - 38 * spread} ${cy + 168 * s}`;
  const skirtR = `M ${cx + 20 * s} ${cy + 44 * s} Q ${cx + 68 * spread} ${cy + 108 * s} ${cx + 82 * spread} ${cy + 162 * s}`;
  const skirtMid = `M ${cx - 18 * s} ${cy + 46 * s} Q ${cx + 8 * spread} ${cy + 130 * s} ${cx + 24 * spread} ${cy + 170 * s}`;
  const leg = `M ${cx + 4 * s} ${cy + 100 * s} L ${cx + 8 * s} ${cy + 168 * s}`;
  const armL = p.armOut
    ? `M ${cx - 18 * s} ${cy + 4 * s} Q ${cx - 48 * s} ${cy + 18 * s} ${cx - 42 * s} ${cy + 52 * s}`
    : `M ${cx - 18 * s} ${cy + 4 * s} L ${cx - 28 * s} ${cy + 48 * s}`;
  const armR = `M ${cx + 18 * s} ${cy + 4 * s} L ${cx + 32 * s} ${cy + 50 * s}`;
  const beret = `M ${cx - 20 * s} ${cy - 62 * s} Q ${cx} ${cy - 78 * s} ${cx + 24 * s} ${cy - 58 * s} L ${cx + 18 * s} ${cy - 54 * s} Q ${cx} ${cy - 68 * s} ${cx - 16 * s} ${cy - 56 * s} Z`;
  const hair = [
    `M ${cx - 20 * s} ${cy - 48 * s} Q ${cx - 38 * s} ${cy - 38 * s} ${cx - 44 * s} ${cy - 18 * s}`,
    `M ${cx - 16 * s} ${cy - 50 * s} Q ${cx - 32 * s} ${cy - 28 * s} ${cx - 36 * s} ${cy - 8 * s}`,
    `M ${cx + 8 * s} ${cy - 54 * s} Q ${cx + 28 * s} ${cy - 42 * s} ${cx + 34 * s} ${cy - 22 * s}`,
  ];
  const faceEyeL = `M ${cx - 10 * s} ${cy - 42 * s} Q ${cx - 6 * s} ${cy - 40 * s} ${cx - 2 * s} ${cy - 42 * s}`;
  const faceEyeR = `M ${cx + 2 * s} ${cy - 42 * s} Q ${cx + 6 * s} ${cy - 40 * s} ${cx + 10 * s} ${cy - 42 * s}`;
  const lip = `M ${cx - 6 * s} ${cy - 34 * s} Q ${cx} ${cy - 30 * s} ${cx + 6 * s} ${cy - 34 * s}`;

  return {
    head,
    neck,
    bodice,
    waist,
    skirtL,
    skirtR,
    skirtMid,
    leg,
    armL,
    armR,
    beret,
    hair,
    faceEyeL,
    faceEyeR,
    lip,
    hemY: cy + 170 * s,
  };
}

export function tulleScribbles(cx: number, cy: number, spread: number, count: number, seed: number) {
  const arcs: string[] = [];
  let s = seed;
  const rnd = () => {
    s = (s * 16807 + 0) % 2147483647;
    return (s & 0xffff) / 0xffff;
  };
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const x0 = cx - 24 + rnd() * 48;
    const y0 = cy + 44 + t * 8;
    const x1 = cx + (rnd() - 0.3) * spread * 1.4;
    const y1 = cy + 90 + rnd() * 80;
    const x2 = cx + (rnd() - 0.2) * spread * 1.6;
    const y2 = cy + 150 + rnd() * 24;
    arcs.push(`M ${x0} ${y0} Q ${x1} ${y1} ${x2} ${y2}`);
  }
  return arcs;
}

export const FIGURE_COLORS = {
  skin: SKIN,
  skinShadow: SKIN_SHADOW,
  hair: HAIR,
  ink: INK,
  inkLight: INK_LIGHT,
  bodice: BODICE,
  tulle: TULLE,
  tulleDeep: TULLE_DEEP,
  beret: BERET,
  gold: GOLD,
} as const;

export function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

export function seg(p: number, a: number, b: number) {
  return clamp01((p - a) / (b - a));
}

export function pathReveal(p: number, delay: number, dur = 0.32) {
  const t = seg(p, delay, delay + dur);
  return { strokeDasharray: 1, strokeDashoffset: 1 - t };
}

export function fade(p: number, delay: number, dur = 0.28) {
  return seg(p, delay, delay + dur);
}
