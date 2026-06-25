import type { RoughCanvas } from "roughjs/bin/canvas";
import {
  buildGroundSwirls,
  buildSpillScribbles,
  buildTulleGhostLayer,
  buildTulleScribbles,
  drawBeret,
  drawChalkHighlights,
  drawDenseHatch,
  drawEditorialFace,
  drawFlowingHair,
  drawScribbleVolume,
  pencilAtScribbles,
  pencilPathsFromArcs,
} from "@/lib/landing/fashion-sketch-scribble";
import {
  croquisFromFigure,
  drawFabricFlicks,
  drawFashionCroquis,
  drawFashionHead,
  drawHumanContour,
  drawHumanHatch,
  drawHumanStroke,
  drawPencilGround,
  outlineInk,
  pencilAlongStrokes,
  softFillInk,
} from "@/lib/landing/fashion-sketch-human";
import {
  clearFashionSketchCanvas,
  fashionSketchLabelFont,
  fashionSketchPalette,
  fashionSketchWashes,
  isFashionSketchDark,
  roughFillStyle,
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
const LOOK1_TULLE_GHOST = buildTulleGhostLayer({
  cx: HERO.cx,
  waistY: 200,
  hemY: HERO.hem,
  spread: 124,
  arcCount: 128,
  seed: 42,
  sweepRight: 0.38,
});
const LOOK1_SPILL = buildSpillScribbles(HERO.cx, HERO.hem, 108, 32, 99);
const LOOK1_GROUND = buildGroundSwirls(HERO.cx, 412, 88, 14, 131);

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

function pencilWash(fill: string) {
  return softFillInk(fill);
}

/** Look I — hero: beret, hatched bodice, animated charcoal tulle cloud. */
function dressHeroTulle(rc: RoughCanvas, ctx: CanvasRenderingContext2D, progress: number) {
  const { cx, hem, footY } = FIGURE_ANCHORS[0];
  const t = Math.min(1, progress);
  const ink = outlineInk();
  const dark = isFashionSketchDark();
  const croquis = croquisFromFigure(cx, hem, footY, 4);
  const waistY = 198;
  if (t <= 0) return;

  drawFashionCroquis(rc, croquis, Math.min(1, t * 3.5));

  if (t > 0.04) {
    drawCanvasLeg(ctx, cx + 6, hem - 20, footY - 28, Math.min(1, (t - 0.04) * 3), dark);
  }

  if (t > 0.06) drawFlowingHair(rc, ctx, cx + 6, 66, Math.min(1, (t - 0.06) * 3));

  if (t > 0.1) {
    drawEditorialFace(rc, ctx, cx + 8, 68, Math.min(1, (t - 0.1) * 3));
    drawBeret(rc, ctx, cx + 4, 58, Math.min(1, (t - 0.12) * 3));
  }

  const neck: [number, number][] = [[cx - 4, 108], [cx + 2, 86], [cx + 10, 108], [cx + 12, 128]];
  const bodiceL: [number, number][] = [
    [cx - 16, 128],
    [cx - 20, 168],
    [cx - 18, 198],
    [cx - 14, waistY],
    [cx - 6, waistY + 4],
  ];
  const bodiceR: [number, number][] = [
    [cx + 14, 128],
    [cx + 18, 168],
    [cx + 16, 198],
    [cx + 12, waistY],
    [cx + 4, waistY + 4],
  ];

  drawHumanStroke(rc, neck, Math.min(1, (t - 0.14) * 2.8), ink, 12);
  drawHumanContour(rc, bodiceL, Math.min(1, (t - 0.16) * 2.6), ink, 20, 4);
  drawHumanContour(rc, bodiceR, Math.min(1, (t - 0.18) * 2.6), ink, 30, 4);
  drawHumanStroke(
    rc,
    [[cx - 20, 228], [cx - 52, 202], [cx - 82, 192], [cx - 102, 212]],
    Math.min(1, (t - 0.2) * 2.6),
    ink,
    40,
  );

  if (t > 0.24) {
    drawDenseHatch(ctx, cx - 14, 132, 26, 64, Math.min(1, (t - 0.24) * 2.2), dark);
    drawDenseHatch(ctx, cx + 2, 132, 22, 64, Math.min(1, (t - 0.26) * 2.2), dark);
    drawChalkHighlights(
      ctx,
      [
        [[cx - 8, 142], [cx - 4, 198]],
        [[cx + 2, 138], [cx + 6, 192]],
        [[cx - 2, 152], [cx + 2, 208]],
        [[cx + 8, 148], [cx + 10, 186]],
        [[cx - 4, 168], [cx + 4, 172]],
      ],
      Math.min(1, (t - 0.28) * 2.2),
    );
  }

  if (t > 0.3) {
    const skirtReveal = Math.min(1, (t - 0.3) / 0.48);
    drawScribbleVolume(rc, ctx, LOOK1_TULLE, skirtReveal);
  }

  if (t > 0.62) {
    const ghostReveal = Math.min(1, (t - 0.62) / 0.2);
    drawScribbleVolume(rc, ctx, LOOK1_TULLE_GHOST, ghostReveal);
  }

  if (t > 0.74) {
    const spillReveal = Math.min(1, (t - 0.74) / 0.16);
    drawScribbleVolume(rc, ctx, LOOK1_SPILL, spillReveal);
  }

  if (t > 0.84) {
    drawScribbleVolume(rc, ctx, LOOK1_GROUND, Math.min(1, (t - 0.84) / 0.12));
  }
}

function drawCanvasLeg(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  reveal: number,
  dark: boolean,
) {
  if (reveal <= 0) return;
  ctx.save();
  ctx.strokeStyle = dark ? "rgba(210,165,130,0.35)" : "rgba(180,130,100,0.42)";
  ctx.lineWidth = 1.1;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y0);
  ctx.lineTo(x + 2, y0 + (y1 - y0) * reveal);
  ctx.stroke();
  ctx.restore();
}

/** Look II — fit-and-flare cocktail dress, pencil waist emphasis. */
function dressCocktailFlare(rc: RoughCanvas, ctx: CanvasRenderingContext2D, progress: number) {
  const { cx, hem, footY } = FIGURE_ANCHORS[1];
  const t = Math.min(1, progress);
  const ink = outlineInk();
  const w = fashionSketchWashes();
  const croquis = croquisFromFigure(cx, hem, footY);
  if (t <= 0) return;

  drawFashionCroquis(rc, croquis, Math.min(1, t * 5));
  drawFashionHead(rc, cx, 64, 0, Math.min(1, (t - 0.04) * 4));

  const bodice: [number, number][] = [
    [cx - 28, 128],
    [cx - 32, 188],
    [cx - 38, 208],
    [cx - 22, 218],
    [cx - 14, hem],
    [cx + 14, hem],
    [cx + 22, 218],
    [cx + 38, 208],
    [cx + 32, 188],
    [cx + 28, 128],
    [cx + 8, 112],
    [cx - 8, 112],
  ];
  const skirtL: [number, number][] = [
    [cx - 14, hem],
    [cx - 48, 318],
    [cx - 62, 348],
    [cx - 48, 368],
    [cx - 12, hem + 6],
  ];
  const skirtR: [number, number][] = [
    [cx + 14, hem],
    [cx + 48, 318],
    [cx + 62, 348],
    [cx + 48, 368],
    [cx + 12, hem + 6],
  ];

  drawHumanStroke(rc, [[cx - 10, 98], [cx, 82], [cx + 10, 98]], Math.min(1, (t - 0.08) * 3), ink, 110);
  drawHumanContour(rc, bodice, Math.min(1, (t - 0.12) * 2.4), ink, 120, 4);
  drawHumanStroke(rc, [[cx - 38, 208], [cx + 38, 208]], Math.min(1, (t - 0.22) * 3), { ...ink, strokeWidth: 1.75 }, 130);
  drawHumanContour(rc, skirtL, Math.min(1, (t - 0.26) * 2.5), ink, 140, 3);
  drawHumanContour(rc, skirtR, Math.min(1, (t - 0.3) * 2.5), ink, 150, 3);

  if (t > 0.38) {
    const tulle = buildTulleScribbles({
      cx,
      waistY: 208,
      hemY: hem,
      spread: 58,
      arcCount: 32,
      seed: 201,
    });
    drawScribbleVolume(rc, ctx, tulle, Math.min(1, (t - 0.38) * 2.2));
  }

  if (t > 0.5) {
    rc.path(
      `M ${cx - 28} 128 L ${cx - 14} ${hem} Q ${cx} ${hem + 8} ${cx + 14} ${hem} L ${cx + 28} 128 Z`,
      pencilWash(isFashionSketchDark() ? w.darkFabric : "rgba(28,28,28,0.14)"),
    );
    rc.circle(cx, 208, 4, {
      ...roughFillStyle(w.goldFill),
      strokeWidth: 0.75,
      roughness: 0.85,
    });
  }

  if (t > 0.66) drawPencilGround(rc, cx, 398, Math.min(1, (t - 0.66) * 3));
}

/** Look III — ball gown, off-shoulder bodice, full tulle skirt in pencil. */
function dressBallGown(rc: RoughCanvas, ctx: CanvasRenderingContext2D, progress: number) {
  const { cx, hem, footY } = FIGURE_ANCHORS[2];
  const t = Math.min(1, progress);
  const ink = outlineInk();
  const w = fashionSketchWashes();
  const croquis = croquisFromFigure(cx, hem, footY, -8);
  if (t <= 0) return;

  drawFashionCroquis(rc, croquis, Math.min(1, t * 5));
  drawFashionHead(rc, cx - 4, 66, -8, Math.min(1, (t - 0.04) * 4));

  const shoulderL: [number, number][] = [
    [cx - 22, 138],
    [cx - 58, 118],
    [cx - 72, 158],
    [cx - 48, 198],
    [cx - 32, 218],
  ];
  const shoulderR: [number, number][] = [
    [cx + 22, 138],
    [cx + 58, 118],
    [cx + 72, 158],
    [cx + 48, 198],
    [cx + 32, 218],
  ];
  const bodice: [number, number][] = [
    [cx - 26, 148],
    [cx - 20, 218],
    [cx - 10, 278],
    [cx + 2, hem],
    [cx + 20, hem - 4],
    [cx + 38, 258],
    [cx + 48, 178],
    [cx + 24, 142],
    [cx - 2, 134],
  ];
  const skirt: [number, number][] = [
    [cx + 2, hem],
    [cx - 38, 308],
    [cx - 62, 338],
    [cx - 52, 368],
    [cx - 18, hem + 8],
    [cx + 18, hem + 8],
    [cx + 52, 368],
    [cx + 62, 338],
    [cx + 38, 308],
    [cx + 2, hem],
  ];

  drawHumanContour(rc, shoulderL, Math.min(1, (t - 0.08) * 2.5), ink, 210, 3);
  drawHumanContour(rc, shoulderR, Math.min(1, (t - 0.12) * 2.5), ink, 220, 3);
  drawHumanContour(rc, bodice, Math.min(1, (t - 0.16) * 2.3), ink, 230, 4);
  drawHumanContour(rc, skirt, Math.min(1, (t - 0.26) * 2.2), ink, 240, 4);

  if (t > 0.36) {
    const tulle = buildTulleScribbles({
      cx,
      waistY: 228,
      hemY: hem + 8,
      spread: 62,
      arcCount: 36,
      seed: 301,
    });
    drawScribbleVolume(rc, ctx, tulle, Math.min(1, (t - 0.36) * 2));
    for (let tier = 0; tier < 2; tier++) {
      const y = 228 + tier * 38;
      drawHumanStroke(
        rc,
        [
          [cx - 40 + tier * 4, y],
          [cx, y + 16],
          [cx + 40 - tier * 4, y],
        ],
        Math.min(1, (t - 0.36 - tier * 0.06) * 2.8),
        { ...roughLightStyle(), strokeWidth: 0.72 },
        250 + tier,
      );
    }
    drawHumanHatch(rc, cx - 28, 248, 54, 72, Math.min(1, (t - 0.44) * 2.5));
    drawHumanHatch(rc, cx + 2, 248, 54, 72, Math.min(1, (t - 0.46) * 2.5));
  }

  if (t > 0.52) {
    rc.path(
      `M ${cx - 26} 148 Q ${cx - 6} 248 ${cx + 2} ${hem} L ${cx + 20} ${hem - 4} Q ${cx + 38} 228 ${cx + 24} 142 Z`,
      pencilWash(isFashionSketchDark() ? w.whiteStrong : "rgba(255,255,255,0.55)"),
    );
    drawHumanStroke(
      rc,
      [[cx - 28, 218], [cx - 18, 228], [cx - 8, 218]],
      Math.min(1, (t - 0.54) * 3),
      { ...ink, strokeWidth: 1.2 },
      280,
    );
  }

  if (t > 0.66) drawPencilGround(rc, cx, 398, Math.min(1, (t - 0.66) * 3));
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
    ctx.fillText("Look I · dress", 98, 420);
    ctx.fillText("Look II · dress", 398, 420);
    ctx.fillText("Look III · dress", 698, 420);
  }
}
