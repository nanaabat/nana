import type { RoughCanvas } from "roughjs/bin/canvas";
import type { Options } from "roughjs/bin/core";
import { isFashionSketchDark, roughLightStyle } from "@/lib/landing/fashion-sketch-theme";

export type CyberPalette = {
  cyan: string;
  cyanSoft: string;
  cyanGlow: string;
  charcoal: string;
  charcoalDeep: string;
  visor: string;
};

export function cyberPalette(): CyberPalette {
  if (isFashionSketchDark()) {
    return {
      cyan: "rgba(0, 229, 255, 0.92)",
      cyanSoft: "rgba(0, 229, 255, 0.28)",
      cyanGlow: "rgba(0, 229, 255, 0.75)",
      charcoal: "rgba(255, 255, 255, 0.1)",
      charcoalDeep: "rgba(255, 255, 255, 0.16)",
      visor: "rgba(0, 229, 255, 0.22)",
    };
  }
  return {
    cyan: "rgba(0, 210, 245, 0.95)",
    cyanSoft: "rgba(0, 210, 245, 0.35)",
    cyanGlow: "rgba(0, 210, 245, 0.8)",
    charcoal: "rgba(18, 18, 20, 0.9)",
    charcoalDeep: "rgba(8, 8, 10, 0.95)",
    visor: "rgba(0, 210, 245, 0.28)",
  };
}

/** Dense charcoal cross-hatching like the reference sketch. */
export function drawCharcoalHatch(
  rc: RoughCanvas,
  x: number,
  y: number,
  w: number,
  h: number,
  reveal: number,
) {
  if (reveal <= 0) return;
  const ghost = { ...roughLightStyle(), strokeWidth: 0.34, roughness: 0.45 };
  const lines = Math.floor(16 * reveal);
  for (let i = 0; i < lines; i++) {
    const px = x + (i / lines) * w;
    rc.line(px, y, px + h * 0.42, y + h, ghost);
    rc.line(px + w * 0.15, y + h * 0.08, px + w * 0.15 - h * 0.28, y + h, {
      ...ghost,
      strokeWidth: 0.28,
    });
  }
}

/** Loose overlapping sketch strokes around a silhouette edge. */
export function drawSketchScribble(
  rc: RoughCanvas,
  path: string,
  style: Options,
  reveal: number,
  passes = 3,
) {
  if (reveal <= 0) return;
  const n = Math.ceil(passes * reveal);
  for (let i = 0; i < n; i++) {
    rc.path(path, { ...style, strokeWidth: (style.strokeWidth ?? 1) * (0.85 + i * 0.08), roughness: (style.roughness ?? 1) + i * 0.15 });
  }
}

type Tendril = { cx: number; cy: number; ex: number; ey: number };

/** Wispy cyan energy curls from shoulders — reference signature. */
export function drawEnergyTendrils(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  branches: Tendril[],
  reveal: number,
) {
  if (reveal <= 0) return;
  const { cyan, cyanGlow } = cyberPalette();
  const count = Math.ceil(branches.length * reveal);
  ctx.save();
  ctx.strokeStyle = cyan;
  ctx.shadowColor = cyanGlow;
  ctx.shadowBlur = isFashionSketchDark() ? 14 : 11;
  ctx.lineWidth = 1.2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (let i = 0; i < count; i++) {
    const b = branches[i];
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.quadraticCurveTo(b.cx, b.cy, b.ex, b.ey);
    ctx.stroke();

    if (reveal > 0.55) {
      const mx = ox * 0.35 + b.cx * 0.65;
      const my = oy * 0.35 + b.cy * 0.65;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.quadraticCurveTo(b.cx + 10, b.cy - 14, b.ex + 8, b.ey - 10);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.ex, b.ey, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = cyan;
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Glowing seam trace — fiber-optic couture lines. */
export function drawTechSeam(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>,
  reveal: number,
  closed = false,
) {
  if (reveal <= 0 || points.length < 2) return;
  const { cyan, cyanGlow } = cyberPalette();
  const total = closed ? points.length : points.length - 1;
  const segs = Math.ceil(total * reveal);
  ctx.save();
  ctx.strokeStyle = cyan;
  ctx.shadowColor = cyanGlow;
  ctx.shadowBlur = isFashionSketchDark() ? 10 : 8;
  ctx.lineWidth = 1.15;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i <= segs; i++) {
    const idx = i % points.length;
    ctx.lineTo(points[idx][0], points[idx][1]);
  }
  ctx.stroke();

  const dotN = Math.floor(points.length * reveal);
  ctx.fillStyle = cyan;
  for (let i = 0; i < dotN; i++) {
    const [x, y] = points[i];
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Angular futuristic visor. */
export function drawCyberVisor(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  flip: number,
  reveal: number,
  ink: Options,
) {
  if (reveal <= 0) return;
  const { visor, cyan, cyanSoft } = cyberPalette();
  const f = flip;
  rc.polygon(
    [
      [cx - 26 * f, cy + 2],
      [cx - 6 * f, cy - 14],
      [cx + 24 * f, cy - 10],
      [cx + 34 * f, cy + 2],
      [cx + 10 * f, cy + 12],
      [cx - 18 * f, cy + 10],
    ],
    { ...ink, fill: visor, fillStyle: "solid", strokeWidth: 1.35, roughness: 1.1 },
  );
  if (reveal > 0.4) {
    ctx.save();
    ctx.strokeStyle = cyanSoft;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx - 8 * f, cy - 4);
    ctx.lineTo(cx + 18 * f, cy - 2);
    ctx.stroke();
    ctx.restore();
  }
  if (reveal > 0.65) {
    drawTechSeam(
      ctx,
      [
        [cx - 20 * f, cy + 4],
        [cx - 4 * f, cy - 8],
        [cx + 16 * f, cy - 6],
        [cx + 26 * f, cy + 2],
      ],
      Math.min(1, (reveal - 0.5) * 2),
    );
  }
}

/** Ground charcoal smudge like reference. */
export function drawGroundSmudge(rc: RoughCanvas, cx: number, y: number, reveal: number) {
  if (reveal <= 0) return;
  const ghost = { ...roughLightStyle(), strokeWidth: 0.65 * reveal };
  rc.line(cx - 42, y, cx + 38, y, ghost);
  rc.line(cx - 28, y + 3, cx + 22, y + 2, { ...ghost, strokeWidth: 0.45 * reveal });
  rc.line(cx - 14, y + 5, cx + 8, y + 4, { ...ghost, strokeWidth: 0.35 * reveal });
}

/** Cyan accent on shoe toe / heel. */
export function drawShoeGlowAccent(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>,
  reveal: number,
) {
  drawTechSeam(ctx, points, reveal, true);
}
