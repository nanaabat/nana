import type { RoughCanvas } from "roughjs/bin/canvas";
import type { SketchLayer } from "@/lib/landing/fashion-editorial-sketch";

export { SKETCH_W, SKETCH_H, HOLD_MS } from "@/lib/landing/fashion-editorial-sketch";

/** Waistlines aligned to tops sketch columns — bottoms continue each look. */
export const PAIRED_LOOKS = [
  { cx: 168, waist: 290, name: "Look I" },
  { cx: 480, waist: 254, name: "Look II" },
  { cx: 792, waist: 250, name: "Look III" },
] as const;

export const BOTTOMS_DRAW_MS = 6800;

const INK = "#1a1a1a";
const INK_LIGHT = "rgba(26,26,26,0.35)";
const LAVENDER = "rgba(196,178,210,0.42)";
const LAVENDER_STROKE = "rgba(196,178,210,0.25)";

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

function waistSeam(rc: RoughCanvas, cx: number, waist: number, progress: number) {
  const t = Math.min(1, progress);
  if (t <= 0) return;
  rc.line(cx - 34, waist, cx + 34, waist, {
    ...roughLight,
    strokeWidth: 0.9 * t,
    stroke: "rgba(26,26,26,0.22)",
  });
}

/** Look I — lavender wide-leg + polka (pairs with Krasnikov coat). */
function bottomLookOne(rc: RoughCanvas, progress: number) {
  const { cx, waist } = PAIRED_LOOKS[0];
  const t = Math.min(1, progress);
  if (t <= 0) return;

  waistSeam(rc, cx, waist, Math.min(1, t * 2));

  if (t > 0.12) {
    rc.path(
      `M ${cx - 24} ${waist} L ${cx - 36} ${waist + 42} L ${cx - 40} ${waist + 118} L ${cx - 34} 362 L ${cx - 16} 364 L ${cx - 10} ${waist + 120} L ${cx - 6} ${waist + 40} Z`,
      { ...roughFill(LAVENDER), stroke: LAVENDER_STROKE, strokeWidth: 1.4 },
    );
    rc.path(
      `M ${cx + 24} ${waist} L ${cx + 36} ${waist + 42} L ${cx + 40} ${waist + 118} L ${cx + 34} 362 L ${cx + 16} 364 L ${cx + 10} ${waist + 120} L ${cx + 6} ${waist + 40} Z`,
      { ...roughFill(LAVENDER), stroke: LAVENDER_STROKE, strokeWidth: 1.4 },
    );
  }

  const dots: [number, number, number][] = [
    [cx - 22, waist + 68, 9],
    [cx - 8, waist + 88, 8],
    [cx + 14, waist + 72, 9],
    [cx + 26, waist + 102, 7],
  ];
  const dotN = Math.floor(dots.length * Math.max(0, (t - 0.38) / 0.45));
  for (let i = 0; i < dotN; i++) {
    const [x, y, r] = dots[i];
    rc.circle(x, y, r, { ...roughInk, fill: "transparent", strokeWidth: 1.2, roughness: 1.5 });
  }

  if (t > 0.55) {
    rc.path(`M ${cx - 42} 360 L ${cx - 12} 360 L ${cx - 16} 352`, roughInk);
    rc.path(`M ${cx + 42} 360 L ${cx + 12} 360 L ${cx + 16} 352`, roughInk);
  }
}

/** Look II — black cigarette trouser + gold detail (pairs with Schiaparelli bustier). */
function bottomLookTwo(rc: RoughCanvas, progress: number) {
  const { cx, waist } = PAIRED_LOOKS[1];
  const t = Math.min(1, progress);
  if (t <= 0) return;

  waistSeam(rc, cx, waist, Math.min(1, t * 2));

  if (t > 0.14) {
    rc.path(
      `M ${cx - 18} ${waist} L ${cx - 22} ${waist + 48} L ${cx - 20} 362 L ${cx - 8} 364 L ${cx - 6} ${waist + 46} Z`,
      { ...roughFill("rgba(28,28,28,0.78)"), strokeWidth: 1.7 },
    );
    rc.path(
      `M ${cx + 18} ${waist} L ${cx + 22} ${waist + 48} L ${cx + 20} 362 L ${cx + 8} 364 L ${cx + 6} ${waist + 46} Z`,
      { ...roughFill("rgba(28,28,28,0.78)"), strokeWidth: 1.7 },
    );
  }

  const golds = [waist + 62, waist + 92, waist + 122];
  const goldN = Math.floor(golds.length * Math.max(0, (t - 0.42) / 0.4));
  for (let i = 0; i < goldN; i++) {
    rc.circle(cx - 14, golds[i], 4, {
      stroke: "#b8860b",
      fill: "rgba(218,165,32,0.5)",
      fillStyle: "solid",
      roughness: 0.9,
      strokeWidth: 0.75,
    });
    rc.circle(cx + 14, golds[i], 4, {
      stroke: "#b8860b",
      fill: "rgba(218,165,32,0.5)",
      fillStyle: "solid",
      roughness: 0.9,
      strokeWidth: 0.75,
    });
  }
}

/** Look III — white polka midi + red accent (pairs with Nina Ricci wing top). */
function bottomLookThree(rc: RoughCanvas, progress: number) {
  const { cx, waist } = PAIRED_LOOKS[2];
  const t = Math.min(1, progress);
  if (t <= 0) return;

  waistSeam(rc, cx, waist, Math.min(1, t * 2));

  if (t > 0.12) {
    rc.path(
      `M ${cx - 20} ${waist} Q ${cx - 52} ${waist + 48} ${cx - 44} ${waist + 118} Q ${cx - 28} 352 ${cx} 356 Q ${cx + 28} 352 ${cx + 44} ${waist + 118} Q ${cx + 52} ${waist + 48} ${cx + 20} ${waist} Z`,
      { ...roughFill("rgba(255,255,255,0.88)"), strokeWidth: 1.6 },
    );
  }

  const dots: [number, number][] = [
    [cx - 10, waist + 58],
    [cx + 12, waist + 72],
    [cx - 24, waist + 98],
    [cx + 22, waist + 110],
    [cx - 6, waist + 130],
  ];
  const n = Math.floor(dots.length * Math.max(0, (t - 0.36) / 0.42));
  for (let i = 0; i < n; i++) {
    const [x, y] = dots[i];
    rc.circle(x, y, 8, { ...roughInk, fill: "transparent", strokeWidth: 1.1 });
  }

  if (t > 0.58) {
    rc.circle(cx - 32, waist + 88, 12, {
      ...roughFill("rgba(220,38,38,0.42)"),
      stroke: "#b91c1c",
      strokeWidth: 0.9,
    });
    rc.circle(cx + 36, waist + 82, 12, {
      ...roughFill("rgba(220,38,38,0.42)"),
      stroke: "#b91c1c",
      strokeWidth: 0.9,
    });
  }
}

function grounds(rc: RoughCanvas, progress: number) {
  const t = Math.min(1, progress);
  if (t <= 0) return;
  PAIRED_LOOKS.forEach(({ cx }) => {
    rc.line(cx - 40, 392, cx + 40, 392, { ...roughLight, strokeWidth: 0.6 * t });
  });
}

function layerProgress(elapsed: number, at: number, duration = 600): number {
  if (elapsed < at) return 0;
  return Math.min(1, (elapsed - at) / duration);
}

const BOTTOMS_LAYERS: SketchLayer[] = [
  { id: "look1-bottom", at: 0, duration: 2000, draw: (rc, p) => bottomLookOne(rc, p) },
  { id: "look2-bottom", at: 1600, duration: 2200, draw: (rc, p) => bottomLookTwo(rc, p) },
  { id: "look3-bottom", at: 3400, duration: 2200, draw: (rc, p) => bottomLookThree(rc, p) },
  { id: "grounds", at: 5400, duration: 1000, draw: (rc, p) => grounds(rc, p) },
];

export function bottomsPencilAt(elapsed: number): { x: number; y: number } {
  if (elapsed < 1600) return { x: 140 + elapsed * 0.03, y: 310 + Math.sin(elapsed * 0.003) * 10 };
  if (elapsed < 3400) return { x: 480, y: 280 + (elapsed - 1600) * 0.035 };
  if (elapsed < 5400) return { x: 760 + (elapsed - 3400) * 0.03, y: 300 + Math.sin(elapsed * 0.004) * 8 };
  return { x: 480, y: 360 };
}

export function renderBottomsSketch(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  showAll = false,
  composite = false,
) {
  if (!composite) {
    ctx.clearRect(0, 0, 960, 440);
  }

  const e = showAll ? BOTTOMS_DRAW_MS : elapsed;

  for (const layer of BOTTOMS_LAYERS) {
    const dur = layer.duration ?? 600;
    const progress = showAll ? 1 : layerProgress(e, layer.at, dur);
    if (progress > 0) {
      try {
        layer.draw(rc, progress);
      } catch {
        /* keep sketch alive */
      }
    }
  }

  if (!composite && (e > 5800 || showAll)) {
    ctx.font = "italic 13px Georgia, 'Times New Roman', serif";
    ctx.fillStyle = "rgba(26,26,26,0.55)";
    ctx.fillText("Look I · bottom", 108, 408);
    ctx.fillText("Look II · bottom", 408, 408);
    ctx.fillText("Look III · bottom", 718, 408);
  }
}
