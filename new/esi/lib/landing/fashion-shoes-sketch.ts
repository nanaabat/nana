import type { RoughCanvas } from "roughjs/bin/canvas";
import type { SketchLayer } from "@/lib/landing/fashion-editorial-sketch-dark";
import { FIGURE_ANCHORS, SKETCH_H, SKETCH_W, HOLD_MS } from "@/lib/landing/fashion-editorial-sketch-dark";
import {
  croquisFromFigure,
  drawFashionCroquis,
  drawHumanContour,
  drawHumanHatch,
  drawHumanStroke,
  drawPencilGround,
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

const SHOE1_STROKES: [number, number][][] = [
  [[142, 360], [138, 378], [148, 402]],
  [[186, 358], [182, 378], [192, 402]],
];

const SHOE2_STROKES: [number, number][][] = [
  [[458, 358], [454, 378], [458, 404]],
  [[502, 358], [498, 378], [502, 404]],
];

const SHOE3_STROKES: [number, number][][] = [
  [[768, 358], [764, 378], [768, 404]],
  [[818, 356], [814, 378], [818, 404]],
];

function shoeOutline(ankleX: number, footY: number, facing: number): [number, number][] {
  const f = facing;
  return [
    [ankleX - 12 * f, footY - 4],
    [ankleX - 6 * f, footY + 14],
    [ankleX + 14 * f, footY + 16],
    [ankleX + 16 * f, footY - 6],
    [ankleX + 4 * f, footY - 12],
    [ankleX - 8 * f, footY - 4],
  ];
}

function heelLine(ankleX: number, footY: number, facing: number): [number, number][] {
  const f = facing;
  return [
    [ankleX - 6 * f, footY + 14],
    [ankleX - 8 * f, footY + 30],
    [ankleX - 6 * f, footY + 44],
  ];
}

function drawPencilShoe(rc: RoughCanvas, ankleX: number, footY: number, lt: number, seed: number) {
  const ink = outlineInk();
  if (lt <= 0) return;
  drawHumanContour(rc, shoeOutline(ankleX, footY, 1), Math.min(1, lt * 2.8), ink, seed, 3);
  drawHumanContour(rc, heelLine(ankleX, footY, 1), Math.min(1, (lt - 0.18) * 3), ink, seed + 10, 2);
  if (lt > 0.4) {
    drawHumanHatch(rc, ankleX - 4, footY + 2, 16, 10, Math.min(1, (lt - 0.4) * 3));
    drawHumanStroke(
      rc,
      [[ankleX + 10, footY - 4], [ankleX + 14, footY + 2]],
      Math.min(1, (lt - 0.48) * 3),
      { ...roughLightStyle(), strokeWidth: 0.55 },
      seed + 20,
    );
  }
}

function shoesEveningPumps(rc: RoughCanvas, _ctx: CanvasRenderingContext2D, progress: number) {
  const { ankleL, ankleR, footY, cx, hem } = FIGURE_ANCHORS[0];
  const t = Math.min(1, progress);
  if (t <= 0) return;
  drawFashionCroquis(rc, croquisFromFigure(cx, hem, footY, 6), Math.min(1, t * 3));
  drawPencilShoe(rc, ankleL, footY, t, 301);
  drawPencilShoe(rc, ankleR, footY, Math.max(0, t - 0.14), 318);
  if (t > 0.58) drawPencilGround(rc, cx, 404, Math.min(1, (t - 0.58) * 3));
}

function shoesCocktailHeels(rc: RoughCanvas, _ctx: CanvasRenderingContext2D, progress: number) {
  const { ankleL, ankleR, footY, cx, hem } = FIGURE_ANCHORS[1];
  const t = Math.min(1, progress);
  if (t <= 0) return;
  drawFashionCroquis(rc, croquisFromFigure(cx, hem, footY), Math.min(1, t * 3));
  [ankleL, ankleR].forEach((ax, i) => {
    const lt = Math.max(0, Math.min(1, (t - i * 0.12) / (1 - i * 0.12 || 1)));
    drawPencilShoe(rc, ax, footY, lt, 401 + i * 20);
  });
  if (t > 0.6) drawPencilGround(rc, cx, 404, Math.min(1, (t - 0.6) * 3));
}

function shoesBallGownHeels(rc: RoughCanvas, _ctx: CanvasRenderingContext2D, progress: number) {
  const { ankleL, ankleR, footY, cx, hem } = FIGURE_ANCHORS[2];
  const t = Math.min(1, progress);
  if (t <= 0) return;
  drawFashionCroquis(rc, croquisFromFigure(cx, hem, footY, -8), Math.min(1, t * 3));
  [ankleL, ankleR].forEach((ax, i) => {
    const lt = Math.max(0, Math.min(1, (t - i * 0.12) / (1 - i * 0.12 || 1)));
    drawPencilShoe(rc, ax, footY, lt, 501 + i * 20);
    if (lt > 0.45) {
      drawHumanStroke(
        rc,
        [[ax - 10, footY - 6], [ax + 8, footY - 8]],
        Math.min(1, (lt - 0.45) * 3),
        outlineInk(),
        520 + i,
      );
    }
  });
  if (t > 0.62) drawPencilGround(rc, cx, 404, Math.min(1, (t - 0.62) * 3));
}

function layerProgress(elapsed: number, at: number, duration = 600): number {
  if (elapsed < at) return 0;
  return Math.min(1, (elapsed - at) / duration);
}

const SHOES_LAYERS: SketchLayer[] = [
  { id: "look1-shoes", at: 0, duration: 2200, draw: (rc, ctx, p) => shoesEveningPumps(rc, ctx, p) },
  { id: "look2-shoes", at: 1900, duration: 2400, draw: (rc, ctx, p) => shoesCocktailHeels(rc, ctx, p) },
  { id: "look3-shoes", at: 4000, duration: 2400, draw: (rc, ctx, p) => shoesBallGownHeels(rc, ctx, p) },
];

export function shoesPencilAt(elapsed: number): { x: number; y: number } {
  if (elapsed < 1900) return pencilAlongStrokes(SHOE1_STROKES, [], 1900, elapsed);
  if (elapsed < 4000) return pencilAlongStrokes(SHOE2_STROKES, [], 2100, elapsed - 1900);
  if (elapsed < 6200) return pencilAlongStrokes(SHOE3_STROKES, [], 2200, elapsed - 4000);
  return { x: 480, y: 392 };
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

  if (!composite && (e > 6600 || showAll)) {
    ctx.font = fashionSketchLabelFont();
    ctx.fillStyle = fashionSketchPalette().label;
    ctx.fillText("Look I — shoes", 88, 420);
    ctx.fillText("Look II — shoes", 388, 420);
    ctx.fillText("Look III — shoes", 688, 420);
  }
}

export const renderBottomsSketch = renderShoesSketch;
