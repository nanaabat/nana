import rough from "roughjs";
import type { RoughCanvas } from "roughjs/bin/canvas";

export function setupFashionCanvas(
  canvas: HTMLCanvasElement,
  sketchW: number,
  sketchH: number,
  fit = false,
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = sketchW * dpr;
  canvas.height = sketchH * dpr;
  if (fit) {
    canvas.style.width = `${sketchW}px`;
    canvas.style.height = `${sketchH}px`;
    canvas.style.maxWidth = "100%";
    canvas.style.maxHeight = "100%";
  } else {
    canvas.style.width = `${sketchW}px`;
    canvas.style.height = `${sketchH}px`;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, rc: rough.canvas(canvas) as RoughCanvas };
}
