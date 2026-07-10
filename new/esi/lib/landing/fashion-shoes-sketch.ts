import type { RoughCanvas } from "roughjs/bin/canvas";
import type { SketchLayer } from "@/lib/landing/fashion-editorial-sketch-dark";
import { FIGURE_ANCHORS, SKETCH_H, SKETCH_W, HOLD_MS } from "@/lib/landing/fashion-editorial-sketch-dark";
import {
  drawHumanContour,
  drawHumanHatch,
  drawHumanStroke,
  outlineInk,
  pencilAlongStrokes,
} from "@/lib/landing/fashion-sketch-human";
import {
  clearFashionSketchCanvas,
  fashionSketchLabelFont,
  fashionSketchPalette,
  roughLightStyle,
} from "@/lib/landing/fashion-sketch-theme";

export { SKETCH_W, SKETCH_H, HOLD_MS };

export const SHOES_DRAW_MS = 7800;
export const BOTTOMS_DRAW_MS = SHOES_DRAW_MS;

export const PAIRED_LOOKS = FIGURE_ANCHORS;

const SHOE_COLS = [
  { cx: 168, y: 250 },
  { cx: 480, y: 250 },
  { cx: 792, y: 250 },
] as const;

const SHOE1_STROKES: [number, number][][] = [
  [[168, 120], [168, 380]],
  [[140, 250], [200, 270], [230, 255]],
];
const SHOE2_STROKES: [number, number][][] = [
  [[480, 120], [480, 380]],
  [[450, 240], [520, 280]],
];
const SHOE3_STROKES: [number, number][][] = [
  [[792, 120], [792, 380]],
  [[770, 240], [840, 260]],
];

function scalePts(pts: [number, number][], ox: number, oy: number, s: number): [number, number][] {
  return pts.map(([x, y]) => [ox + (x - ox) * s, oy + (y - oy) * s]);
}

/** Couture strappy stiletto. `s` = 1 hero size, ~0.35 on dress ankles. */
function drawStrappyStiletto(
  rc: RoughCanvas,
  cx: number,
  y: number,
  lt: number,
  seed: number,
  s = 1,
) {
  const ink = outlineInk();
  const light = { ...roughLightStyle(), strokeWidth: 0.85 * Math.max(0.55, s) };
  if (lt <= 0) return;

  drawHumanStroke(
    rc,
    scalePts([[cx, y - 110], [cx, y + 130]], cx, y, s),
    Math.min(1, lt * 3),
    { ...light, strokeWidth: 0.45 * s },
    seed,
  );

  const sole = scalePts(
    [
      [cx - 8, y],
      [cx + 6, y + 28],
      [cx + 58, y + 34],
      [cx + 72, y + 12],
      [cx + 52, y - 4],
      [cx + 10, y - 10],
    ],
    cx,
    y,
    s,
  );
  const heel = scalePts(
    [
      [cx - 2, y + 22],
      [cx - 14, y + 70],
      [cx - 8, y + 118],
    ],
    cx,
    y,
    s,
  );
  const ankle = scalePts(
    [
      [cx - 28, y - 36],
      [cx - 8, y - 48],
      [cx + 24, y - 42],
      [cx + 34, y - 18],
      [cx + 12, y - 6],
    ],
    cx,
    y,
    s,
  );

  drawHumanContour(rc, sole, Math.min(1, lt * 2), ink, seed + 2, 4);
  drawHumanContour(rc, heel, Math.min(1, (lt - 0.12) * 2.4), ink, seed + 8, 3);
  drawHumanContour(rc, ankle, Math.min(1, (lt - 0.24) * 2.2), ink, seed + 14, 4);
  drawHumanStroke(
    rc,
    scalePts([[cx + 18, y + 4], [cx + 44, y + 18]], cx, y, s),
    Math.min(1, (lt - 0.4) * 3),
    light,
    seed + 20,
  );
  drawHumanStroke(
    rc,
    scalePts([[cx + 8, y - 16], [cx + 36, y + 2]], cx, y, s),
    Math.min(1, (lt - 0.48) * 3),
    light,
    seed + 26,
  );
  if (lt > 0.58) {
    drawHumanHatch(rc, cx + 8 * s, y, 28 * s, 16 * s, Math.min(1, (lt - 0.6) * 3));
  }
}

function drawPlatformBootie(
  rc: RoughCanvas,
  cx: number,
  y: number,
  lt: number,
  seed: number,
  s = 1,
) {
  const ink = outlineInk();
  const light = { ...roughLightStyle(), strokeWidth: 0.8 * Math.max(0.55, s) };
  if (lt <= 0) return;

  drawHumanStroke(
    rc,
    scalePts([[cx, y - 120], [cx, y + 135]], cx, y, s),
    Math.min(1, lt * 3),
    { ...light, strokeWidth: 0.45 * s },
    seed,
  );

  const platform = scalePts(
    [
      [cx - 22, y + 8],
      [cx - 14, y + 48],
      [cx + 64, y + 48],
      [cx + 74, y + 10],
      [cx + 52, y - 4],
      [cx - 6, y - 4],
    ],
    cx,
    y,
    s,
  );
  const shaft = scalePts(
    [
      [cx - 26, y - 56],
      [cx - 22, y + 4],
      [cx + 48, y + 4],
      [cx + 44, y - 52],
      [cx + 12, y - 66],
      [cx - 10, y - 60],
    ],
    cx,
    y,
    s,
  );
  const heel = scalePts(
    [
      [cx - 10, y + 44],
      [cx - 22, y + 90],
      [cx - 10, y + 120],
    ],
    cx,
    y,
    s,
  );

  drawHumanContour(rc, platform, Math.min(1, lt * 2), ink, seed + 2, 4);
  drawHumanContour(rc, shaft, Math.min(1, (lt - 0.14) * 2.1), ink, seed + 10, 4);
  drawHumanContour(rc, heel, Math.min(1, (lt - 0.28) * 2.4), ink, seed + 18, 3);
  if (lt > 0.45) {
    drawHumanStroke(
      rc,
      scalePts([[cx - 4, y - 36], [cx + 22, y - 20], [cx + 16, y + 2]], cx, y, s),
      Math.min(1, (lt - 0.45) * 2.6),
      light,
      seed + 26,
    );
  }
  if (lt > 0.55) drawHumanHatch(rc, cx, y - 40 * s, 30 * s, 36 * s, Math.min(1, (lt - 0.55) * 3));
}

function drawPointedPump(
  rc: RoughCanvas,
  cx: number,
  y: number,
  lt: number,
  seed: number,
  s = 1,
) {
  const ink = outlineInk();
  const light = { ...roughLightStyle(), strokeWidth: 0.8 * Math.max(0.55, s) };
  if (lt <= 0) return;

  drawHumanStroke(
    rc,
    scalePts([[cx, y - 110], [cx, y + 130]], cx, y, s),
    Math.min(1, lt * 3),
    { ...light, strokeWidth: 0.45 * s },
    seed,
  );

  const vamp = scalePts(
    [
      [cx - 10, y - 18],
      [cx - 2, y + 24],
      [cx + 48, y + 30],
      [cx + 78, y + 8],
      [cx + 62, y - 12],
      [cx + 16, y - 28],
    ],
    cx,
    y,
    s,
  );
  const heel = scalePts(
    [
      [cx - 2, y + 18],
      [cx - 16, y + 78],
      [cx - 6, y + 118],
    ],
    cx,
    y,
    s,
  );

  drawHumanContour(rc, vamp, Math.min(1, lt * 2), ink, seed + 2, 5);
  drawHumanContour(rc, heel, Math.min(1, (lt - 0.16) * 2.4), ink, seed + 12, 3);
  drawHumanStroke(
    rc,
    scalePts([[cx + 10, y - 12], [cx + 42, y + 2]], cx, y, s),
    Math.min(1, (lt - 0.4) * 3),
    light,
    seed + 22,
  );
  if (lt > 0.55) drawHumanHatch(rc, cx + 8 * s, y - 4 * s, 32 * s, 18 * s, Math.min(1, (lt - 0.55) * 3));
}

function shoesLook1(rc: RoughCanvas, _ctx: CanvasRenderingContext2D, progress: number) {
  const t = Math.min(1, progress);
  if (t <= 0) return;
  drawStrappyStiletto(rc, SHOE_COLS[0].cx, SHOE_COLS[0].y, t, 301, 1);
}

function shoesLook2(rc: RoughCanvas, _ctx: CanvasRenderingContext2D, progress: number) {
  const t = Math.min(1, progress);
  if (t <= 0) return;
  drawPlatformBootie(rc, SHOE_COLS[1].cx, SHOE_COLS[1].y, t, 401, 1);
}

function shoesLook3(rc: RoughCanvas, _ctx: CanvasRenderingContext2D, progress: number) {
  const t = Math.min(1, progress);
  if (t <= 0) return;
  drawPointedPump(rc, SHOE_COLS[2].cx, SHOE_COLS[2].y, t, 501, 1);
}

function layerProgress(elapsed: number, at: number, duration = 600): number {
  if (elapsed < at) return 0;
  return Math.min(1, (elapsed - at) / duration);
}

const SHOES_LAYERS: SketchLayer[] = [
  { id: "look1-shoes", at: 0, duration: 2200, draw: (rc, ctx, p) => shoesLook1(rc, ctx, p) },
  { id: "look2-shoes", at: 1900, duration: 2400, draw: (rc, ctx, p) => shoesLook2(rc, ctx, p) },
  { id: "look3-shoes", at: 4000, duration: 2400, draw: (rc, ctx, p) => shoesLook3(rc, ctx, p) },
];

export function shoesPencilAt(elapsed: number): { x: number; y: number } {
  if (elapsed < 1900) return pencilAlongStrokes(SHOE1_STROKES, [], 1900, elapsed);
  if (elapsed < 4000) return pencilAlongStrokes(SHOE2_STROKES, [], 2100, elapsed - 1900);
  if (elapsed < 6200) return pencilAlongStrokes(SHOE3_STROKES, [], 2200, elapsed - 4000);
  return { x: 480, y: 260 };
}

export const bottomsPencilAt = shoesPencilAt;

export function renderShoesSketch(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  showAll = false,
  composite = false,
) {
  if (!composite) {
    clearFashionSketchCanvas(ctx, SKETCH_W, SKETCH_H);
  }

  const e = showAll ? SHOES_DRAW_MS : elapsed;

  if (composite) {
    const a1 = FIGURE_ANCHORS[0];
    const a2 = FIGURE_ANCHORS[1];
    const a3 = FIGURE_ANCHORS[2];
    const p1 = showAll ? 1 : layerProgress(e, 0, 2200);
    const p2 = showAll ? 1 : layerProgress(e, 1900, 2400);
    const p3 = showAll ? 1 : layerProgress(e, 4000, 2400);
    drawStrappyStiletto(rc, (a1.ankleL + a1.ankleR) / 2, a1.footY - 8, p1, 301, 0.32);
    drawPlatformBootie(rc, (a2.ankleL + a2.ankleR) / 2, a2.footY - 8, p2, 401, 0.32);
    drawPointedPump(rc, (a3.ankleL + a3.ankleR) / 2, a3.footY - 8, p3, 501, 0.32);
    return;
  }

  for (const layer of SHOES_LAYERS) {
    const dur = layer.duration ?? 600;
    const progress = showAll ? 1 : layerProgress(e, layer.at, dur);
    if (progress > 0) {
      try {
        layer.draw(rc, ctx, progress);
      } catch {
        /* keep sketch alive */
      }
    }
  }

  if (e > 6600 || showAll) {
    ctx.font = fashionSketchLabelFont();
    ctx.fillStyle = fashionSketchPalette().label;
    ctx.fillText("Look I", 118, 420);
    ctx.fillText("Look II", 428, 420);
    ctx.fillText("Look III", 728, 420);
  }
}

export const renderBottomsSketch = renderShoesSketch;
