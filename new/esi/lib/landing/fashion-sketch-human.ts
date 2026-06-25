import type { RoughCanvas } from "roughjs/bin/canvas";
import type { Options } from "roughjs/bin/core";
import { roughInkStyle, roughLightStyle } from "@/lib/landing/fashion-sketch-theme";

/** Deterministic micro-jitter — each pass lands slightly off like a real hand. */
function jitter(seed: number, amount: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return (x - Math.floor(x) - 0.5) * 2 * amount;
}

export type CroquisAnchors = {
  cx: number;
  headY: number;
  shoulderY: number;
  waistY: number;
  hem: number;
  footY: number;
  lean: number;
};

export function croquisFromFigure(cx: number, hem: number, footY: number, lean = 0): CroquisAnchors {
  return {
    cx,
    headY: 68,
    shoulderY: 118,
    waistY: 198,
    hem,
    footY,
    lean,
  };
}

/**
 * Step 1 — fashion croquis: center line, shoulders, waist, hips.
 * Real illustrators leave these ghost lines on the page.
 */
export function drawFashionCroquis(rc: RoughCanvas, c: CroquisAnchors, reveal: number) {
  if (reveal <= 0) return;
  const ghost = { ...roughLightStyle(), strokeWidth: 0.42 * reveal, roughness: 0.9 };
  const { cx, headY, shoulderY, waistY, hem, footY, lean } = c;

  rc.line(cx + lean, headY, cx + lean * 0.3, footY - 8, ghost);
  rc.line(cx - 22 + lean, shoulderY, cx + 22 + lean, shoulderY, { ...ghost, strokeWidth: 0.38 * reveal });
  rc.line(cx - 18, waistY, cx + 18, waistY, { ...ghost, strokeWidth: 0.34 * reveal });
  rc.ellipse(cx + lean * 0.5, headY - 8, 10, 12, { ...ghost, strokeWidth: 0.4 * reveal });
  rc.line(cx - 14, hem - 4, cx + 14, hem - 4, { ...ghost, strokeWidth: 0.32 * reveal });
}

function polylineLength(points: [number, number][]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i][0] - points[i - 1][0];
    const dy = points[i][1] - points[i - 1][1];
    len += Math.hypot(dx, dy);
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

function pointsToPath(points: [number, number][]): string {
  if (points.length === 0) return "";
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i][0]} ${points[i][1]}`;
  }
  return d;
}

function jitterPoints(points: [number, number][], seed: number, amount: number): [number, number][] {
  return points.map(([x, y], i) => [x + jitter(seed + i, amount), y + jitter(seed + i + 50, amount)]);
}

/**
 * Step 2 — one pencil stroke drawn progressively (tip follows the line).
 */
export function drawHumanStroke(
  rc: RoughCanvas,
  points: [number, number][],
  reveal: number,
  style: Options,
  seed = 0,
) {
  if (reveal <= 0 || points.length < 2) return;
  const partial = partialPolyline(points, reveal);
  rc.path(pointsToPath(partial), style);
  if (reveal > 0.72 && reveal < 0.98) {
    const search = jitterPoints(partial, seed, 1.8);
    rc.path(pointsToPath(search), {
      ...style,
      strokeWidth: (style.strokeWidth ?? 1) * 0.55,
      roughness: (style.roughness ?? 1) + 0.25,
    });
  }
}

/**
 * Step 3 — contour: 2–4 overlapping passes, open or closed, no flat fill first.
 */
export function drawHumanContour(
  rc: RoughCanvas,
  points: [number, number][],
  reveal: number,
  style: Options,
  seed = 0,
  passes = 3,
) {
  if (reveal <= 0) return;
  const n = Math.ceil(passes * Math.min(1, reveal * 1.15));
  for (let i = 0; i < n; i++) {
    const passReveal = Math.min(1, reveal * (0.5 + i * 0.2));
    const amt = i * 2.2;
    const pts = jitterPoints(points, seed + i * 17, amt);
    drawHumanStroke(
      rc,
      pts,
      passReveal,
      {
        ...style,
        fill: "transparent",
        fillStyle: "solid",
        strokeWidth: (style.strokeWidth ?? 2) * (0.88 + i * 0.06),
        roughness: (style.roughness ?? 1.5) + i * 0.12,
      },
      seed + i,
    );
  }
}

/** Step 4 — gravity fold lines (quick flicks, not geometry). */
export function drawFabricFlicks(
  rc: RoughCanvas,
  flicks: [number, number][][],
  reveal: number,
  style: Options,
  seed = 0,
) {
  const count = Math.ceil(flicks.length * reveal);
  for (let i = 0; i < count; i++) {
    drawHumanStroke(rc, flicks[i], Math.min(1, reveal * 1.2 - i * 0.08), style, seed + i);
  }
}

/** Step 5 — tone built with pencil hatching, not solid blocks. */
export function drawHumanHatch(
  rc: RoughCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  reveal: number,
  angle = 0.45,
) {
  if (reveal <= 0) return;
  const ghost = { ...roughLightStyle(), strokeWidth: 0.36, roughness: 0.55 };
  const lines = Math.floor(14 * reveal);
  for (let i = 0; i < lines; i++) {
    const px = x + (i / lines) * w;
    rc.line(px, y, px + h * angle, y + h, ghost);
    if (i % 2 === 0) {
      rc.line(px + w * 0.12, y + 4, px + w * 0.12 - h * 0.22, y + h, {
        ...ghost,
        strokeWidth: 0.28,
      });
    }
  }
}

/** Pencil tip samples along human stroke sequences. */
export function pencilAlongStrokes(
  strokes: [number, number][][],
  strokeStarts: number[],
  totalMs: number,
  elapsed: number,
): { x: number; y: number } {
  if (strokes.length === 0) return { x: 480, y: 220 };
  const t = Math.max(0, Math.min(1, elapsed / totalMs));
  const segMs = 1 / strokes.length;
  const segIdx = Math.min(strokes.length - 1, Math.floor(t / segMs));
  const localT = (t - segIdx * segMs) / segMs;
  const pts = strokes[segIdx];
  const partial = partialPolyline(pts, localT);
  const tip = partial[partial.length - 1] ?? pts[0];
  const wobble = jitter(elapsed * 0.01 + segIdx, 2.5);
  return { x: tip[0] + wobble, y: tip[1] + jitter(elapsed * 0.01 + segIdx + 99, 2) };
}

export function outlineInk(): Options {
  return { ...roughInkStyle(), fill: "transparent", fillStyle: "solid", strokeWidth: 1.65, roughness: 2.05, bowing: 1.7 };
}

export function softFillInk(fill: string): Options {
  return { ...roughInkStyle(), fill, fillStyle: "solid", strokeWidth: 1.45, roughness: 1.65 };
}

/** Fashion illustration head — oval, hair sweep, no hard features. */
export function drawFashionHead(rc: RoughCanvas, cx: number, cy: number, lean: number, reveal: number) {
  if (reveal <= 0) return;
  const ghost = { ...roughLightStyle(), strokeWidth: 0.55, roughness: 1.1 };
  const ink = outlineInk();
  rc.ellipse(cx + lean * 0.4, cy, 10, 12, { ...ghost, strokeWidth: 0.52 * reveal });
  if (reveal > 0.35) {
    drawHumanStroke(
      rc,
      [
        [cx + lean * 0.4 - 8, cy - 6],
        [cx + lean * 0.4 + 12, cy - 10],
        [cx + lean * 0.4 + 18, cy + 2],
      ],
      Math.min(1, (reveal - 0.3) * 3),
      { ...ink, strokeWidth: 1.1 },
      88,
    );
    rc.path(`M ${cx + lean * 0.4 - 4} ${cy + 4} Q ${cx + lean * 0.4} ${cy + 8} ${cx + lean * 0.4 + 6} ${cy + 4}`, {
      ...ghost,
      strokeWidth: 0.45,
    });
  }
}

/** Charcoal smudge at feet — runway sketch convention. */
export function drawPencilGround(rc: RoughCanvas, cx: number, y: number, reveal: number) {
  if (reveal <= 0) return;
  const ghost = { ...roughLightStyle(), strokeWidth: 0.62 * reveal, roughness: 0.85 };
  rc.line(cx - 40, y, cx + 36, y, ghost);
  rc.line(cx - 24, y + 3, cx + 18, y + 2, { ...ghost, strokeWidth: 0.42 * reveal });
}
