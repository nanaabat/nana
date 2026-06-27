import type { RoughCanvas } from "roughjs/bin/canvas";

export const SKETCH_W = 960;
export const SKETCH_H = 440;
export const DRAW_MS = 7200;
export const HOLD_MS = 3200;

const INK = "#1a1a1a";
const INK_LIGHT = "rgba(26,26,26,0.35)";

const roughInk = { stroke: INK, roughness: 1.35, bowing: 1.1, strokeWidth: 2 };
const roughLight = { stroke: INK_LIGHT, roughness: 0.8, bowing: 0.6, strokeWidth: 0.85 };
const roughFill = (fill: string) => ({
  stroke: INK,
  roughness: 1.2,
  bowing: 0.8,
  strokeWidth: 1.45,
  fill,
  fillStyle: "solid" as const,
});

export type SketchLayer = {
  id: string;
  at: number;
  duration?: number;
  draw: (rc: RoughCanvas, progress: number) => void;
};

/** Left — voluminous polka coat (lavender wash). */
function figureKrasnikov(rc: RoughCanvas, progress: number) {
  const cx = 168;
  const t = Math.min(1, progress);
  if (t <= 0) return;

  if (t > 0.08) {
    rc.path(
      `M ${cx - 58} 118 Q ${cx - 72} 160 ${cx - 62} 220 L ${cx - 48} 268 Q ${cx - 20} 278 ${cx} 282 Q ${cx + 20} 278 ${cx + 48} 268 L ${cx + 62} 220 Q ${cx + 72} 160 ${cx + 58} 118 Q ${cx} 108 ${cx - 58} 118 Z`,
      { ...roughFill("rgba(196,178,210,0.42)"), strokeWidth: 0.5, roughness: 1.8, stroke: "rgba(196,178,210,0.2)" },
    );
  }

  if (t > 0.2) {
    rc.path(
      `M ${cx - 60} 116 Q ${cx - 78} 168 ${cx - 64} 228 L ${cx - 50} 272 Q ${cx - 18} 286 ${cx} 290 Q ${cx + 18} 286 ${cx + 50} 272 L ${cx + 64} 228 Q ${cx + 78} 168 ${cx + 60} 116 Q ${cx} 102 ${cx - 60} 116 Z`,
      roughInk,
    );
    rc.path(`M ${cx - 22} 108 Q ${cx} 96 ${cx + 22} 108 L ${cx + 16} 128 L ${cx - 16} 128 Z`, {
      ...roughInk,
      fill: "rgba(30,30,30,0.08)",
      fillStyle: "solid",
    });
  }

  const dots: [number, number, number][] = [
    [cx - 38, 168, 11],
    [cx - 12, 188, 9],
    [cx - 42, 210, 8],
    [cx + 8, 172, 10],
    [cx + 32, 198, 9],
    [cx - 8, 228, 12],
    [cx + 28, 238, 8],
    [cx - 28, 248, 7],
  ];
  const dotCount = Math.floor(dots.length * Math.max(0, (t - 0.35) / 0.45));
  for (let i = 0; i < dotCount; i++) {
    const [x, y, r] = dots[i];
    rc.circle(x, y, r, { ...roughInk, fill: "transparent", strokeWidth: 1.3, roughness: 1.6 });
  }

  if (t > 0.55) {
    rc.path(`M ${cx - 22} 288 L ${cx - 6} 288`, { ...roughInk, strokeWidth: 1.2 });
    rc.path(`M ${cx + 22} 288 L ${cx + 6} 288`, { ...roughInk, strokeWidth: 1.2 });
  }

  if (t > 0.75) {
    [
      [cx - 48, 88, 4],
      [cx - 38, 78, 3],
      [cx - 52, 72, 3.5],
      [cx + 44, 92, 3],
    ].forEach(([x, y, r]) => {
      rc.circle(x, y, r, { ...roughInk, strokeWidth: 0.8, roughness: 2, fill: INK, fillStyle: "solid" });
    });
  }
}

/** Center — Schiaparelli strapless + wide hat. */
function figureSchiaparelli(rc: RoughCanvas, progress: number) {
  const cx = 480;
  const t = Math.min(1, progress);
  if (t <= 0) return;

  if (t > 0.05) {
    rc.ellipse(cx, 78, 88, 18, { ...roughInk, fill: "#fff", fillStyle: "solid", strokeWidth: 1.4 });
    rc.line(cx - 44, 78, cx + 44, 78, { ...roughInk, strokeWidth: 1.2 });
  }

  if (t > 0.15) {
    rc.ellipse(cx, 108, 22, 28, {
      ...roughFill("rgba(210,165,130,0.35)"),
      stroke: "rgba(210,165,130,0.2)",
      strokeWidth: 0.4,
    });
  }

  if (t > 0.25) {
    rc.path(
      `M ${cx - 28} 132 L ${cx - 36} 148 L ${cx - 32} 248 Q ${cx} 256 ${cx + 32} 248 L ${cx + 36} 148 L ${cx + 28} 132 Z`,
      { ...roughFill("rgba(28,28,28,0.72)"), strokeWidth: 2, roughness: 1.2 },
    );
  }

  const buttons = [168, 198, 228, 258];
  const btnN = Math.floor(buttons.length * Math.max(0, (t - 0.45) / 0.4));
  for (let i = 0; i < btnN; i++) {
    rc.circle(cx, buttons[i], 6, {
      stroke: "#b8860b",
      fill: "rgba(218,165,32,0.55)",
      fillStyle: "solid",
      roughness: 0.9,
      strokeWidth: 0.9,
    });
  }

  if (t > 0.6) {
    rc.line(cx - 32, 254, cx + 32, 254, { ...roughInk, strokeWidth: 1.1 });
  }
}

/** Right — Nina Ricci polka mini + wing cape. */
function figureNinaRicci(rc: RoughCanvas, progress: number) {
  const cx = 792;
  const t = Math.min(1, progress);
  if (t <= 0) return;

  if (t > 0.05) {
    rc.ellipse(cx, 82, 100, 22, { ...roughFill("rgba(15,15,15,0.85)"), strokeWidth: 1.6 });
  }

  if (t > 0.12) {
    rc.path(
      `M ${cx - 18} 138 Q ${cx - 95} 120 ${cx - 88} 188 Q ${cx - 72} 248 ${cx - 20} 228 Q ${cx} 210 ${cx + 20} 228 Q ${cx + 72} 248 ${cx + 88} 188 Q ${cx + 95} 120 ${cx + 18} 138 Z`,
      { ...roughFill("rgba(245,245,245,0.5)"), strokeWidth: 1.2, roughness: 1.5 },
    );
  }

  if (t > 0.22) {
    rc.path(
      `M ${cx - 24} 148 L ${cx - 30} 168 L ${cx - 22} 248 L ${cx + 22} 248 L ${cx + 30} 168 L ${cx + 24} 148 Z`,
      { ...roughFill("rgba(255,255,255,0.85)"), strokeWidth: 1.7 },
    );
  }

  const dots: [number, number][] = [
    [cx - 8, 178],
    [cx + 10, 188],
    [cx - 14, 208],
    [cx + 6, 218],
    [cx - 50, 168],
    [cx + 48, 172],
    [cx - 62, 210],
    [cx + 58, 205],
  ];
  const n = Math.floor(dots.length * Math.max(0, (t - 0.38) / 0.42));
  for (let i = 0; i < n; i++) {
    const [x, y] = dots[i];
    rc.circle(x, y, 9, { ...roughInk, fill: "transparent", strokeWidth: 1.2 });
  }

  if (t > 0.18) {
    rc.ellipse(cx, 118, 18, 22, {
      ...roughFill("rgba(120,82,58,0.38)"),
      stroke: "rgba(120,82,58,0.15)",
      strokeWidth: 0.4,
    });
  }

  if (t > 0.62) {
    rc.circle(cx - 38, 198, 14, { ...roughFill("rgba(220,38,38,0.45)"), stroke: "#b91c1c", strokeWidth: 1 });
    rc.circle(cx + 42, 192, 14, { ...roughFill("rgba(220,38,38,0.45)"), stroke: "#b91c1c", strokeWidth: 1 });
  }

  if (t > 0.55) {
    rc.line(cx - 30, 250, cx + 30, 250, { ...roughInk, strokeWidth: 1.1 });
  }
}

function groundsAndSplatters(rc: RoughCanvas, progress: number) {
  const t = Math.min(1, progress);
  if (t <= 0) return;
  [168, 480, 792].forEach((cx) => {
    rc.line(cx - 40, 392, cx + 40, 392, { ...roughLight, strokeWidth: 0.6 * t });
  });
  if (t > 0.35) {
    [
      [120, 320],
      [420, 280],
      [720, 300],
      [860, 260],
    ].forEach(([x, y]) => {
      rc.circle(x, y, 2.5, { stroke: INK, fill: INK, fillStyle: "solid", roughness: 2, strokeWidth: 0.5 });
    });
  }
}

function layerProgress(elapsed: number, at: number, duration = 600): number {
  if (elapsed < at) return 0;
  return Math.min(1, (elapsed - at) / duration);
}

export const EDITORIAL_LAYERS: SketchLayer[] = [
  {
    id: "fig1-coat",
    at: 0,
    duration: 2200,
    draw: (rc, p) => figureKrasnikov(rc, p),
  },
  {
    id: "fig2-hat-dress",
    at: 1800,
    duration: 2400,
    draw: (rc, p) => figureSchiaparelli(rc, p),
  },
  {
    id: "fig3-wings",
    at: 3800,
    duration: 2600,
    draw: (rc, p) => figureNinaRicci(rc, p),
  },
  {
    id: "finish",
    at: 6000,
    duration: 1200,
    draw: (rc, p) => groundsAndSplatters(rc, p),
  },
];

export function pencilAt(elapsed: number): { x: number; y: number } {
  if (elapsed < 1800) return { x: 120 + elapsed * 0.028, y: 120 + Math.sin(elapsed * 0.003) * 12 };
  if (elapsed < 3800) return { x: 480, y: 95 + (elapsed - 1800) * 0.045 };
  if (elapsed < 6000) return { x: 792, y: 115 + (elapsed - 3800) * 0.04 };
  return { x: 480, y: 385 };
}

export function renderEditorialSketch(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  showAll = false,
  skipLabels = false,
) {
  ctx.clearRect(0, 0, SKETCH_W, SKETCH_H);

  const e = showAll ? DRAW_MS : elapsed;

  for (const layer of EDITORIAL_LAYERS) {
    const dur = layer.duration ?? 600;
    const progress = showAll ? 1 : layerProgress(e, layer.at, dur);
    if (progress > 0) {
      try {
        layer.draw(rc, progress);
      } catch {
        /* keep sketch alive if one stroke fails */
      }
    }
  }

  if (!skipLabels && (e > 6500 || showAll)) {
    ctx.font = "italic 13px Georgia, 'Times New Roman', serif";
    ctx.fillStyle = "rgba(26,26,26,0.55)";
    ctx.fillText("Look I · top", 118, 408);
    ctx.fillText("Look II · top", 418, 408);
    ctx.fillText("Look III · top", 728, 408);
  }
}
