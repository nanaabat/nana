import type { RoughCanvas } from "roughjs/bin/canvas";
import { SHOES_DRAW_MS, renderShoesSketch } from "@/lib/landing/fashion-shoes-sketch";
import { DRAW_MS, renderEditorialSketch, SKETCH_H, SKETCH_W } from "@/lib/landing/fashion-editorial-sketch-dark";
import { clearFashionSketchCanvas, fashionSketchLabelFont, fashionSketchPalette } from "@/lib/landing/fashion-sketch-theme";

function drawUnifiedLookLabels(ctx: CanvasRenderingContext2D) {
  ctx.font = fashionSketchLabelFont();
  ctx.fillStyle = fashionSketchPalette().label;
  ctx.fillText("Look I", 128, 420);
  ctx.fillText("Look II", 428, 420);
  ctx.fillText("Look III", 728, 420);
}

export function renderMergedCollection(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  dressesElapsed: number,
  shoesElapsed: number,
  merge: number,
  showAll = false,
) {
  clearFashionSketchCanvas(ctx, SKETCH_W, SKETCH_H);

  const dressesE = showAll ? DRAW_MS : dressesElapsed;
  const shoesE = showAll ? SHOES_DRAW_MS : shoesElapsed;
  const m = showAll ? 1 : Math.max(0, Math.min(1, merge));

  renderEditorialSketch(rc, ctx, dressesE, showAll, true);

  if (m > 0.02) {
    ctx.save();
    ctx.globalAlpha = m;
    renderShoesSketch(rc, ctx, shoesE, showAll, true);
    ctx.restore();
  }

  if (showAll || m > 0.72) {
    drawUnifiedLookLabels(ctx);
  }
}
