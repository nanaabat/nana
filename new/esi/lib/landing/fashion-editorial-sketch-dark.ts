import type { RoughCanvas } from "roughjs/bin/canvas";
import {
  buildSpillScribbles,
  buildTulleScribbles,
  pencilAtScribbles,
  pencilPathsFromArcs,
} from "@/lib/landing/fashion-sketch-scribble";
import {
  croquisFromFigure,
  drawFashionCroquis,
  drawFashionHead,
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

export const SKETCH_W = 960;
export const SKETCH_H = 440;
export const DRAW_MS = 11400;
export const HOLD_MS = 3200;

export const FIGURE_ANCHORS = [
  { cx: 168, hem: 368, footY: 398, ankleL: 142, ankleR: 186, name: "Look I" },
  { cx: 480, hem: 344, footY: 388, ankleL: 458, ankleR: 502, name: "Look II" },
  { cx: 792, hem: 346, footY: 388, ankleL: 768, ankleR: 818, name: "Look III" },
] as const;

const HERO = FIGURE_ANCHORS[0];
const LOOK1_TULLE = buildTulleScribbles({
  cx: HERO.cx,
  waistY: 198,
  hemY: HERO.hem,
  spread: 118,
  arcCount: 128,
  seed: 42,
  sweepRight: 0.42,
});
const LOOK1_SPILL = buildSpillScribbles(HERO.cx, HERO.hem, 108, 32, 99);

const LOOK1_STROKES: [number, number][][] = [
  [[HERO.cx, 56], [HERO.cx + 4, 118], [HERO.cx + 6, 198]],
  [[HERO.cx + 22, 108], [HERO.cx + 38, 138], [HERO.cx + 28, 178]],
  [[HERO.cx - 18, 118], [HERO.cx - 28, 168], [HERO.cx - 22, 218]],
  [[HERO.cx - 14, 128], [HERO.cx - 10, 198], [HERO.cx - 6, 268]],
  [[HERO.cx + 10, 128], [HERO.cx + 14, 198], [HERO.cx + 12, 268]],
  ...pencilPathsFromArcs(LOOK1_TULLE, 16),
  ...pencilPathsFromArcs(LOOK1_SPILL, 5),
];

export const FIGURE_WAISTS = FIGURE_ANCHORS;

const LOOK2_STROKES: [number, number][][] = [
  [[480, 56], [480, 118], [480, 198], [480, 344]],
  [[418, 112], [378, 98], [362, 128], [388, 148]],
  [[542, 112], [582, 98], [598, 128], [572, 148]],
  [[448, 128], [442, 208], [438, 288], [434, 344]],
  [[512, 128], [518, 208], [522, 288], [526, 344]],
  [[434, 344], [398, 358], [378, 372]],
  [[526, 344], [562, 358], [582, 372]],
];

const LOOK3_STROKES: [number, number][][] = [
  [[788, 58], [786, 118], [784, 198], [782, 346]],
  [[750, 122], [712, 108], [698, 148], [718, 178]],
  [[826, 124], [868, 108], [882, 148], [862, 178]],
  [[762, 138], [748, 218], [738, 298], [732, 346]],
  [[814, 138], [828, 218], [842, 278], [848, 318]],
  [[732, 346], [688, 328], [658, 358], [628, 372]],
];

/** Look I - haute couture ballgown: deep V wrap + structured radiating pleats. */
function dressHeroTulle(rc: RoughCanvas, ctx: CanvasRenderingContext2D, progress: number) {
  const { cx, hem, footY } = FIGURE_ANCHORS[0];
  const t = Math.min(1, progress);
  const ink = outlineInk();
  const light = { ...roughLightStyle(), strokeWidth: 0.75 };
  const croquis = croquisFromFigure(cx, hem, footY, 4);
  const waistY = 198;
  if (t <= 0) return;

  drawFashionCroquis(rc, croquis, Math.min(1, t * 3.5));
  drawFashionHead(rc, cx + 2, 62, 0, Math.min(1, (t - 0.04) * 4));

  const vNeck: [number, number][] = [
    [cx - 26, 116],
    [cx, 172],
    [cx + 26, 116],
  ];
  const bodice: [number, number][] = [
    [cx - 26, 116],
    [cx - 32, 150],
    [cx - 30, waistY],
    [cx - 10, waistY + 8],
    [cx + 10, waistY + 8],
    [cx + 30, waistY],
    [cx + 32, 150],
    [cx + 26, 116],
  ];

  drawHumanStroke(rc, vNeck, Math.min(1, (t - 0.08) * 3), ink, 10);
  drawHumanContour(rc, bodice, Math.min(1, (t - 0.12) * 2.4), ink, 20, 4);
  drawHumanStroke(rc, [[cx - 20, 116], [cx - 12, 96], [cx - 2, 108]], Math.min(1, (t - 0.16) * 3), light, 30);
  drawHumanStroke(rc, [[cx + 20, 116], [cx + 12, 96], [cx + 2, 108]], Math.min(1, (t - 0.18) * 3), light, 40);
  drawHumanStroke(rc, [[cx - 30, waistY], [cx + 30, waistY]], Math.min(1, (t - 0.22) * 3), { ...ink, strokeWidth: 1.7 }, 50);

  // Structured couture skirt: radiating pleat strokes (not scribble cloud)
  if (t > 0.28) {
    const skirtT = Math.min(1, (t - 0.28) / 0.55);
    const pleats = 18;
    for (let i = 0; i < pleats; i++) {
      const u = i / (pleats - 1);
      const reveal = Math.min(1, Math.max(0, (skirtT - u * 0.55) / 0.45));
      if (reveal <= 0) continue;
      const x0 = cx - 28 + u * 56;
      const x1 = cx - 118 + u * 236;
      drawHumanStroke(
        rc,
        [
          [x0, waistY + 6],
          [cx - 40 + u * 80, waistY + 70],
          [x1, hem + (u < 0.5 ? 4 : -2)],
        ],
        reveal,
        i % 3 === 0 ? ink : light,
        60 + i,
      );
    }
    // Outer silhouette
    drawHumanContour(
      rc,
      [
        [cx - 30, waistY],
        [cx - 95, waistY + 90],
        [cx - 120, hem],
        [cx, hem + 14],
        [cx + 120, hem],
        [cx + 95, waistY + 90],
        [cx + 30, waistY],
      ],
      Math.min(1, (skirtT - 0.35) * 2),
      ink,
      90,
      3,
    );
  }

  if (t > 0.88) drawPencilGround(rc, cx, 412, Math.min(1, (t - 0.88) * 4));
}

/** Look II - architectural column gown with geometric paneling. */
function dressCocktailFlare(rc: RoughCanvas, ctx: CanvasRenderingContext2D, progress: number) {
  const { cx, hem, footY } = FIGURE_ANCHORS[1];
  const t = Math.min(1, progress);
  const ink = outlineInk();
  const light = { ...roughLightStyle(), strokeWidth: 0.75 };
  const croquis = croquisFromFigure(cx, hem, footY);
  if (t <= 0) return;

  drawFashionCroquis(rc, croquis, Math.min(1, t * 5));
  drawFashionHead(rc, cx, 64, 0, Math.min(1, (t - 0.04) * 4));

  // High round neck + structured column
  const neck: [number, number][] = [
    [cx - 16, 112],
    [cx - 10, 96],
    [cx + 10, 96],
    [cx + 16, 112],
  ];
  const bodice: [number, number][] = [
    [cx - 24, 112],
    [cx - 28, 158],
    [cx - 32, 208],
    [cx - 26, 248],
    [cx - 18, hem],
    [cx + 18, hem],
    [cx + 26, 248],
    [cx + 32, 208],
    [cx + 28, 158],
    [cx + 24, 112],
  ];

  drawHumanContour(rc, neck, Math.min(1, (t - 0.08) * 3), ink, 110, 3);
  drawHumanContour(rc, bodice, Math.min(1, (t - 0.12) * 2.2), ink, 120, 4);

  // Geometric panel seams
  drawHumanStroke(rc, [[cx - 32, 208], [cx + 32, 208]], Math.min(1, (t - 0.26) * 3), { ...ink, strokeWidth: 1.55 }, 130);
  drawHumanStroke(rc, [[cx - 24, 138], [cx - 28, 208]], Math.min(1, (t - 0.3) * 2.8), light, 140);
  drawHumanStroke(rc, [[cx + 24, 138], [cx + 28, 208]], Math.min(1, (t - 0.32) * 2.8), light, 150);
  drawHumanStroke(rc, [[cx - 14, 112], [cx - 18, 208], [cx - 14, 288]], Math.min(1, (t - 0.36) * 2.4), light, 160);
  drawHumanStroke(rc, [[cx + 14, 112], [cx + 18, 208], [cx + 14, 288]], Math.min(1, (t - 0.38) * 2.4), light, 170);
  drawHumanStroke(rc, [[cx - 20, 248], [cx + 20, 248]], Math.min(1, (t - 0.44) * 3), ink, 180);
  drawHumanStroke(rc, [[cx - 12, 298], [cx + 12, 298]], Math.min(1, (t - 0.5) * 3), light, 190);

  // Hip cutout / panel accent (Look II signature)
  if (t > 0.52) {
    const cutL: [number, number][] = [
      [cx - 28, 218],
      [cx - 42, 238],
      [cx - 30, 258],
      [cx - 22, 248],
    ];
    const cutR: [number, number][] = [
      [cx + 28, 218],
      [cx + 42, 238],
      [cx + 30, 258],
      [cx + 22, 248],
    ];
    drawHumanContour(rc, cutL, Math.min(1, (t - 0.52) * 2.6), ink, 200, 3);
    drawHumanContour(rc, cutR, Math.min(1, (t - 0.56) * 2.6), ink, 210, 3);
  }

  if (t > 0.62) {
    drawHumanHatch(rc, cx - 20, 120, 18, 80, Math.min(1, (t - 0.62) * 2.5));
    drawHumanHatch(rc, cx + 2, 120, 18, 80, Math.min(1, (t - 0.65) * 2.5));
  }

  if (t > 0.72) drawPencilGround(rc, cx, 398, Math.min(1, (t - 0.72) * 3));
}

/** Look III - winged-shoulder sculptural mermaid gown. */
function dressBallGown(rc: RoughCanvas, ctx: CanvasRenderingContext2D, progress: number) {
  const { cx, hem, footY } = FIGURE_ANCHORS[2];
  const t = Math.min(1, progress);
  const ink = outlineInk();
  const light = { ...roughLightStyle(), strokeWidth: 0.7 };
  const croquis = croquisFromFigure(cx, hem, footY, -8);
  if (t <= 0) return;

  drawFashionCroquis(rc, croquis, Math.min(1, t * 5));
  drawFashionHead(rc, cx - 2, 64, -4, Math.min(1, (t - 0.04) * 4));

  // Dramatic wing / bow shoulders
  const wingL: [number, number][] = [
    [cx - 14, 122],
    [cx - 48, 88],
    [cx - 88, 108],
    [cx - 92, 148],
    [cx - 68, 178],
    [cx - 38, 168],
    [cx - 20, 148],
  ];
  const wingR: [number, number][] = [
    [cx + 14, 122],
    [cx + 48, 88],
    [cx + 88, 108],
    [cx + 92, 148],
    [cx + 68, 178],
    [cx + 38, 168],
    [cx + 20, 148],
  ];
  // Fitted mermaid body
  const bodice: [number, number][] = [
    [cx - 18, 128],
    [cx - 22, 168],
    [cx - 18, 218],
    [cx - 14, 268],
    [cx - 10, hem - 20],
    [cx - 22, hem + 4],
    [cx + 22, hem + 4],
    [cx + 10, hem - 20],
    [cx + 14, 268],
    [cx + 18, 218],
    [cx + 22, 168],
    [cx + 18, 128],
    [cx + 4, 118],
    [cx - 4, 118],
  ];

  drawHumanContour(rc, wingL, Math.min(1, (t - 0.08) * 2.1), ink, 210, 5);
  drawHumanContour(rc, wingR, Math.min(1, (t - 0.12) * 2.1), ink, 220, 5);
  drawHumanContour(rc, bodice, Math.min(1, (t - 0.2) * 2.1), ink, 230, 4);

  // Wing fold detail
  if (t > 0.36) {
    drawHumanStroke(rc, [[cx - 48, 108], [cx - 62, 138], [cx - 42, 158]], Math.min(1, (t - 0.36) * 2.6), light, 240);
    drawHumanStroke(rc, [[cx + 48, 108], [cx + 62, 138], [cx + 42, 158]], Math.min(1, (t - 0.4) * 2.6), light, 250);
    drawHumanStroke(rc, [[cx - 70, 128], [cx - 78, 148]], Math.min(1, (t - 0.44) * 3), light, 260);
    drawHumanStroke(rc, [[cx + 70, 128], [cx + 78, 148]], Math.min(1, (t - 0.46) * 3), light, 270);
  }

  // Hip drape + trumpet flare
  if (t > 0.5) {
    const drapeL: [number, number][] = [
      [cx - 16, 248],
      [cx - 38, 268],
      [cx - 28, 288],
      [cx - 12, 278],
    ];
    const drapeR: [number, number][] = [
      [cx + 16, 248],
      [cx + 38, 268],
      [cx + 28, 288],
      [cx + 12, 278],
    ];
    drawHumanContour(rc, drapeL, Math.min(1, (t - 0.5) * 2.4), ink, 280, 3);
    drawHumanContour(rc, drapeR, Math.min(1, (t - 0.54) * 2.4), ink, 290, 3);
    drawHumanHatch(rc, cx - 12, 148, 24, 100, Math.min(1, (t - 0.58) * 2.2));
  }

  if (t > 0.7) drawPencilGround(rc, cx, 398, Math.min(1, (t - 0.7) * 3));
}

function layerProgress(elapsed: number, at: number, duration = 600): number {
  if (elapsed < at) return 0;
  return Math.min(1, (elapsed - at) / duration);
}

export type SketchLayer = {
  id: string;
  at: number;
  duration?: number;
  draw: (rc: RoughCanvas, ctx: CanvasRenderingContext2D, progress: number) => void;
};

export const EDITORIAL_LAYERS: SketchLayer[] = [
  { id: "look1-hero", at: 0, duration: 4200, draw: (rc, ctx, p) => dressHeroTulle(rc, ctx, p) },
  { id: "look2-gown", at: 2800, duration: 3200, draw: (rc, ctx, p) => dressCocktailFlare(rc, ctx, p) },
  { id: "look3-gown", at: 5600, duration: 3400, draw: (rc, ctx, p) => dressBallGown(rc, ctx, p) },
];

export function pencilAt(elapsed: number): { x: number; y: number } {
  if (elapsed < 2800) {
    const t = Math.min(1, elapsed / 2800);
    if (t > 0.32 && t < 0.88) {
      const skirtT = (t - 0.32) / 0.56;
      return pencilAtScribbles(LOOK1_TULLE, skirtT);
    }
    return pencilAlongStrokes(LOOK1_STROKES, [], 2800, elapsed);
  }
  if (elapsed < 5600) return pencilAlongStrokes(LOOK2_STROKES, [], 2800, elapsed - 2800);
  if (elapsed < 9200) return pencilAlongStrokes(LOOK3_STROKES, [], 3600, elapsed - 5600);
  return { x: 480, y: 378 };
}

export function renderEditorialSketch(
  rc: RoughCanvas,
  ctx: CanvasRenderingContext2D,
  elapsed: number,
  showAll = false,
  skipLabels = false,
) {
  clearFashionSketchCanvas(ctx, SKETCH_W, SKETCH_H);

  const e = showAll ? DRAW_MS : elapsed;

  for (const layer of EDITORIAL_LAYERS) {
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

  if (!skipLabels && (e > 9400 || showAll)) {
    ctx.font = fashionSketchLabelFont();
    ctx.fillStyle = fashionSketchPalette().label;
    ctx.fillText("Look I", 118, 420);
    ctx.fillText("Look II", 428, 420);
    ctx.fillText("Look III", 728, 420);
  }
}
