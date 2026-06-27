import type { RoughCanvas } from "roughjs/bin/canvas";
import { renderBottomsSketch, BOTTOMS_DRAW_MS } from "@/lib/landing/fashion-bottoms-sketch";
import { DRAW_MS, renderEditorialSketch } from "@/lib/landing/fashion-editorial-sketch";

function drawUnifiedLookLabels(ctx: CanvasRenderingContext2D) {
  ctx.font = "italic 12px Georgia, 'Times New Roman', serif";
  ctx.fillStyle = "rgba(26,26,26,0.55)";
  ctx.fillText("Look I", 128, 418);
  ctx.fillText("Look II", 428, 418);
  ctx.fillText("Look III", 728, 418);
}

export function renderMergedCollection(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  topsElapsed: number,
  bottomsElapsed: number,
  merge: number,
  showAll = false,
) {
  ctx.clearRect(0, 0, 960, 440);

  const topsE = showAll ? DRAW_MS : topsElapsed;
  const bottomsE = showAll ? BOTTOMS_DRAW_MS : bottomsElapsed;
  const m = showAll ? 1 : Math.max(0, Math.min(1, merge));

  renderEditorialSketch(rc, ctx, topsE, showAll, true);

  if (m > 0.02) {
    ctx.save();
    ctx.globalAlpha = m;
    ctx.translate(-220 * (1 - m), 0);
    renderBottomsSketch(rc, ctx, bottomsE, showAll, true);
    ctx.restore();
  }

  if (showAll || m > 0.72) {
    drawUnifiedLookLabels(ctx);
  }
}
