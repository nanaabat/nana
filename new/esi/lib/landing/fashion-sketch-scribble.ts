import type { RoughCanvas } from "roughjs/bin/canvas";
import type { Options } from "roughjs/bin/core";
import { drawHumanStroke } from "@/lib/landing/fashion-sketch-human";
import { isFashionSketchDark, roughInkStyle, roughLightStyle } from "@/lib/landing/fashion-sketch-theme";

function jitter(seed: number, amount: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return (x - Math.floor(x) - 0.5) * 2 * amount;
}

function polylineLength(points: [number, number][]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    len += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  return len;
}

function partialPolyline(points: [number, number][], reveal: number): [number, number][] {
  if (reveal >= 1) return points;
  if (reveal <= 0 || points.length < 2) return [points[0]];
  const total = polylineLength(points);
  const target = total * reveal;
  const out: [number, number][] = [points[0]];
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (walked + seg >= target) {
      const t = (target - walked) / seg;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      break;
    }
    walked += seg;
    out.push(b);
  }
  return out;
}

function sampleQuadratic(
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  steps: number,
): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    pts.push([
      u * u * x0 + 2 * u * t * cx + t * t * x1,
      u * u * y0 + 2 * u * t * cy + t * t * y1,
    ]);
  }
  return pts;
}

export type TulleScribbleConfig = {
  cx: number;
  waistY: number;
  hemY: number;
  spread: number;
  arcCount: number;
  seed?: number;
  /** Bias arcs toward positive X (reference skirt sweep). */
  sweepRight?: number;
};

/** Gestural tulle arcs — dense overlapping charcoal like hand-drawn fashion sketch. */
export function buildTulleScribbles(cfg: TulleScribbleConfig): [number, number][][] {
  const { cx, waistY, hemY, spread, arcCount, seed = 0, sweepRight = 0.35 } = cfg;
  const arcs: [number, number][][] = [];

  for (let i = 0; i < arcCount; i++) {
    const t = i / Math.max(1, arcCount - 1);
    const angle = -Math.PI * 0.88 + t * Math.PI * 1.72 + sweepRight * 0.28;
    const layer = i % 8;
    const sx = cx + jitter(seed + i * 3, 8) + Math.cos(angle) * (6 + layer * 1.8);
    const sy = waistY + layer * 2.5 + jitter(seed + i, 5);
    const reach = spread * (0.48 + (i % 11) * 0.06 + Math.abs(Math.sin(i * 0.55 + seed)) * 0.28);
    const ex = cx + Math.cos(angle) * reach + jitter(seed + i + 11, 22) + sweepRight * spread * 0.4;
    const ey = hemY + 6 + Math.abs(Math.sin(angle)) * 32 + jitter(seed + i + 22, 26);
    const cpx = (sx + ex) * 0.48 + jitter(seed + i + 33, spread * 0.42);
    const cpy = sy + (ey - sy) * (0.32 + (i % 6) * 0.09) + jitter(seed + i + 44, 18);

    arcs.push(sampleQuadratic(sx, sy, cpx, cpy, ex, ey, 9 + (i % 5)));
  }

  return arcs;
}

/** Lighter second-pass scribbles — fills gaps between main arcs. */
export function buildTulleGhostLayer(cfg: TulleScribbleConfig): [number, number][][] {
  return buildTulleScribbles({
    ...cfg,
    arcCount: Math.floor(cfg.arcCount * 0.55),
    seed: (cfg.seed ?? 0) + 791,
    spread: cfg.spread * 1.08,
  });
}

export function buildSpillScribbles(
  cx: number,
  hemY: number,
  spread: number,
  count: number,
  seed: number,
): [number, number][][] {
  const arcs: [number, number][][] = [];
  for (let i = 0; i < count; i++) {
    const sx = cx + jitter(seed + i, spread * 0.55) + i * 2.2;
    const sy = hemY - 12 + jitter(seed + i + 5, 12);
    const ex = sx + jitter(seed + i + 10, spread * 1.1) + 18;
    const ey = hemY + 18 + jitter(seed + i + 15, 34);
    const cpx = (sx + ex) * 0.5 + jitter(seed + i + 20, 28);
    const cpy = sy + 22 + jitter(seed + i + 25, 16);
    arcs.push(sampleQuadratic(sx, sy, cpx, cpy, ex, ey, 6));
  }
  return arcs;
}

/** Horizontal ground swirl — reference floor scribbles. */
export function buildGroundSwirls(cx: number, y: number, spread: number, count: number, seed: number) {
  const arcs: [number, number][][] = [];
  for (let i = 0; i < count; i++) {
    const sx = cx - spread + jitter(seed + i, spread * 0.8);
    const ex = cx + spread + jitter(seed + i + 3, spread * 0.9);
    const sy = y + jitter(seed + i + 6, 6);
    const ey = sy + jitter(seed + i + 9, 8);
    arcs.push([
      [sx, sy],
      [sx + (ex - sx) * 0.35, sy + 4],
      [sx + (ex - sx) * 0.65, ey - 2],
      [ex, ey],
    ]);
  }
  return arcs;
}

function pencilColor(i: number, dark: boolean, light = false): string {
  const a = light
    ? 0.12 + (i % 5) * 0.04
    : 0.18 + (i % 7) * 0.08 + (i % 3) * 0.06;
  if (dark) return `rgba(245, 245, 247, ${Math.min(0.72, a + 0.22)})`;
  return `rgba(12, 12, 14, ${Math.min(0.82, a + 0.28)})`;
}

/** Native canvas stroke — reads as real pencil pressure, not vector CAD. */
export function drawCanvasPencilPath(
  ctx: CanvasRenderingContext2D,
  points: [number, number][],
  reveal: number,
  color: string,
  width: number,
) {
  const partial = partialPolyline(points, reveal);
  if (partial.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(partial[0][0], partial[0][1]);
  for (let i = 1; i < partial.length; i++) {
    const wobble = jitter(i * 17 + partial[i][0], 0.35);
    ctx.lineTo(partial[i][0] + wobble, partial[i][1] + wobble * 0.6);
  }
  ctx.stroke();
  ctx.restore();
}

function drawOneScribbleArc(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  points: [number, number][],
  arcReveal: number,
  index: number,
) {
  if (arcReveal <= 0) return;
  const dark = isFashionSketchDark();
  const w = 0.45 + (index % 6) * 0.32;
  drawCanvasPencilPath(ctx, points, arcReveal, pencilColor(index, dark), w);

  if (arcReveal > 0.55) {
    const ghostPts = points.map(([x, y], pi) => [
      x + jitter(index + pi, 1.6),
      y + jitter(index + pi + 40, 1.2),
    ] as [number, number]);
    drawCanvasPencilPath(ctx, ghostPts, Math.min(1, (arcReveal - 0.4) * 1.4), pencilColor(index, dark, true), w * 0.55);
  }

  if (index % 4 === 0 && arcReveal > 0.85) {
    const roughStyle: Options = {
      ...roughLightStyle(),
      stroke: pencilColor(index, dark),
      strokeWidth: w * 0.7,
      roughness: 2.1,
      bowing: 1.65,
    };
    drawHumanStroke(rc, points, 1, roughStyle, index);
  }
}

/**
 * Arc-by-arc animated scribble — each stroke draws progressively like a hand.
 * globalReveal 0→1 walks the full arc list.
 */
export function drawScribbleVolume(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  arcs: [number, number][][],
  globalReveal: number,
) {
  if (globalReveal <= 0 || arcs.length === 0) return;
  const pos = globalReveal * arcs.length;
  const fullCount = Math.floor(pos);
  const partial = pos - fullCount;

  for (let i = 0; i < fullCount; i++) {
    drawOneScribbleArc(rc, ctx, arcs[i], 1, i);
  }
  if (fullCount < arcs.length) {
    drawOneScribbleArc(rc, ctx, arcs[fullCount], Math.max(0.08, partial), fullCount);
  }
}

export function drawChalkHighlights(
  ctx: CanvasRenderingContext2D,
  segments: [number, number][][],
  reveal: number,
) {
  const n = Math.ceil(segments.length * reveal);
  const dark = isFashionSketchDark();
  ctx.save();
  ctx.strokeStyle = dark ? "rgba(255,255,255,0.38)" : "rgba(255,255,255,0.92)";
  ctx.lineWidth = 0.65;
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const [a, b] = segments[i];
    const t = Math.min(1, reveal * segments.length - i);
    ctx.globalAlpha = t;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawDenseHatch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  reveal: number,
  dark: boolean,
) {
  const lines = Math.floor(22 * reveal);
  ctx.save();
  ctx.strokeStyle = dark ? "rgba(245,245,247,0.14)" : "rgba(12,12,14,0.22)";
  ctx.lineWidth = 0.42;
  ctx.lineCap = "round";
  for (let i = 0; i < lines; i++) {
    const px = x + (i / lines) * w;
    ctx.beginPath();
    ctx.moveTo(px, y);
    ctx.lineTo(px + h * 0.38 + jitter(i, 3), y + h);
    ctx.stroke();
    if (i % 2 === 0) {
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(px + w * 0.1, y + 2);
      ctx.lineTo(px + w * 0.1 - h * 0.2, y + h);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

export function drawBeret(rc: RoughCanvas, ctx: CanvasRenderingContext2D, cx: number, cy: number, reveal: number) {
  if (reveal <= 0) return;
  const dark = isFashionSketchDark();
  const ink = { ...roughInkStyle(), strokeWidth: 1.5, roughness: 2, fill: "transparent", fillStyle: "solid" as const };
  const brim: [number, number][] = [
    [cx - 20, cy - 8],
    [cx - 8, cy - 16],
    [cx + 12, cy - 14],
    [cx + 22, cy - 6],
    [cx + 8, cy - 2],
    [cx - 12, cy - 4],
  ];
  drawHumanStroke(rc, brim, Math.min(1, reveal * 2.5), ink, 601);
  drawDenseHatch(ctx, cx - 14, cy - 14, 28, 10, Math.min(1, (reveal - 0.2) * 2), dark);
  if (reveal > 0.45) {
    drawChalkHighlights(ctx, [[[cx - 6, cy - 12], [cx + 8, cy - 13]]], Math.min(1, (reveal - 0.4) * 2));
  }
}

export function drawFlowingHair(rc: RoughCanvas, ctx: CanvasRenderingContext2D, cx: number, cy: number, reveal: number) {
  if (reveal <= 0) return;
  const dark = isFashionSketchDark();
  const hair: [number, number][][] = [];
  for (let i = 0; i < 14; i++) {
    const y0 = cy - 10 + (i % 5) * 3;
    hair.push([
      [cx + 10, y0],
      [cx - 8 - i * 2, y0 - 2],
      [cx - 32 - i * 4, y0 + 4],
      [cx - 58 - i * 5, y0 + 10 + (i % 3) * 4],
      [cx - 78 - i * 3, y0 + 18],
    ]);
  }
  const n = Math.ceil(hair.length * reveal);
  for (let i = 0; i < n; i++) {
    const color = dark ? `rgba(245,245,247,${0.28 + (i % 4) * 0.08})` : `rgba(72,58,42,${0.22 + (i % 4) * 0.1})`;
    drawCanvasPencilPath(ctx, hair[i], Math.min(1, reveal * 1.15 - i * 0.04), color, 0.55 + (i % 3) * 0.2);
    if (i % 3 === 0) {
      drawHumanStroke(rc, hair[i], Math.min(1, reveal * 1.1 - i * 0.05), {
        ...roughLightStyle(),
        strokeWidth: 0.5,
        roughness: 1.8,
      }, 700 + i);
    }
  }
}

export function drawEditorialFace(rc: RoughCanvas, ctx: CanvasRenderingContext2D, cx: number, cy: number, reveal: number) {
  if (reveal <= 0) return;
  const dark = isFashionSketchDark();
  const skin = dark ? "rgba(210,165,130,0.22)" : "rgba(210,165,130,0.38)";
  const ink = { ...roughInkStyle(), strokeWidth: 0.95, roughness: 1.65 };

  drawCanvasPencilPath(
    ctx,
    [[cx - 9, cy], [cx - 8, cy - 10], [cx + 2, cy - 12], [cx + 10, cy - 8], [cx + 9, cy + 4], [cx, cy + 8], [cx - 9, cy]],
    Math.min(1, reveal * 2),
    dark ? "rgba(210,165,130,0.55)" : "rgba(120,82,58,0.45)",
    0.85,
  );

  if (reveal > 0.35) {
    drawDenseHatch(ctx, cx - 6, cy - 4, 12, 10, Math.min(1, (reveal - 0.3) * 2), dark);
    rc.path(`M ${cx - 4} ${cy + 2} Q ${cx} ${cy + 5} ${cx + 5} ${cy + 2}`, { ...ink, strokeWidth: 0.7 });
    drawCanvasPencilPath(ctx, [[cx - 4, cy - 2], [cx - 1, cy - 2]], Math.min(1, (reveal - 0.4) * 3), ink.stroke as string, 0.55);
    drawCanvasPencilPath(ctx, [[cx + 2, cy - 2], [cx + 5, cy - 2]], Math.min(1, (reveal - 0.42) * 3), ink.stroke as string, 0.55);
  }
}

export function drawPencilHighlights(rc: RoughCanvas, segments: [number, number][][], reveal: number) {
  /* legacy rough path — prefer drawChalkHighlights on ctx */
  const count = Math.ceil(segments.length * reveal);
  for (let i = 0; i < count; i++) {
    drawHumanStroke(rc, segments[i], 1, {
      stroke: isFashionSketchDark() ? "rgba(255,255,255,0.35)" : "rgba(255,255,255,0.88)",
      strokeWidth: 0.5,
      roughness: 0.9,
      bowing: 0.5,
    }, 900 + i);
  }
}

export function pencilPathsFromArcs(arcs: [number, number][][], max = 12): [number, number][][] {
  if (arcs.length === 0) return [];
  const step = Math.max(1, Math.floor(arcs.length / max));
  const paths: [number, number][][] = [];
  for (let i = 0; i < arcs.length; i += step) {
    paths.push(arcs[i]);
  }
  return paths;
}

/** Pencil tip tracks animated scribble index. */
export function pencilAtScribbles(arcs: [number, number][][], reveal: number): { x: number; y: number } {
  if (arcs.length === 0) return { x: 168, y: 200 };
  const pos = Math.max(0, Math.min(arcs.length - 0.01, reveal * arcs.length));
  const idx = Math.floor(pos);
  const local = pos - idx;
  const arc = arcs[Math.min(idx, arcs.length - 1)];
  const partial = partialPolyline(arc, Math.max(0.05, local));
  const tip = partial[partial.length - 1] ?? arc[0];
  return { x: tip[0], y: tip[1] };
}
