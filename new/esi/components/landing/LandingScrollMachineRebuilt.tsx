"use client";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

type MergeChoice = "branch" | "merge";
type PmChoice = "restart" | "continue";
type PhaseRange = { start: number; end: number };

/**
 * Story scroll map (0..1). One visible beat at a time; short crossfades only at handoffs.
 * 0 blank → open CAD → connect ESI → 2D trace → 4-view → 3D+save snapshot →
 * reopen → cowork merge gate → outcome → ship → client pivot → trace gate → outcome → fin.
 */
const PHASES: PhaseRange[] = [
  { start: 0.0, end: 0.05 }, // 0 blank
  { start: 0.05, end: 0.11 }, // 1 open CAD
  { start: 0.11, end: 0.17 }, // 2 connect ESI
  { start: 0.17, end: 0.24 }, // 3 2D trace
  { start: 0.24, end: 0.31 }, // 4 four-view sheet
  { start: 0.31, end: 0.56 }, // 5 fullscreen 3D → door work → save pulse (hold)
  { start: 0.56, end: 0.7 }, // 6 reopen CAD → ESI sync → exact frame restored
  { start: 0.7, end: 0.8 }, // 7 collab ping → Alex update → branch/merge gate
  { start: 0.8, end: 0.84 }, // 8 merge outcome
  { start: 0.84, end: 0.9 }, // 9 ship
  { start: 0.9, end: 0.94 }, // 10 client pivot (context only)
  { start: 0.94, end: 0.99 }, // 11 trace-back gate (interactive)
  { start: 0.99, end: 0.995 }, // 12 trace outcome
  { start: 0.995, end: 1.0 }, // 13 finish
];

const MERGE_RAW_GATE = PHASES[7].end;
const MERGE_STORY_HOLD = MERGE_RAW_GATE - 0.004;
/** Phase 7: collaboration icon → teammate update message → merge/branch UI. */
const CAD_P7 = PHASES[7].start;
const CAD_P7_COLLAB_ICON_START = CAD_P7 + 0.004;
const CAD_P7_COLLAB_ICON_FULL = CAD_P7 + 0.02;
const CAD_P7_MESSAGE_START = CAD_P7 + 0.022;
const CAD_P7_MESSAGE_FULL = CAD_P7 + 0.044;
const CAD_P7_MERGE_UI_START = CAD_P7 + 0.05;
const CAD_P7_MERGE_UI_FULL = CAD_P7 + 0.072;
const PM_RAW_GATE = PHASES[11].end;
const PM_STORY_HOLD = PM_RAW_GATE - 0.004;
const AUTO_PICK_DELAY_MS = 2600;
/** Sheet → fullscreen handoff window (inside phase 4/5 overlap). */
const CAD_SHEET_TO_3D_CROSS_START = PHASES[5].start - 0.016;
const CAD_SHEET_TO_3D_CROSS_END = PHASES[5].start + 0.024;
/**
 * Phase 5 internal timeline (PHASES[5] 0.31..0.56) — scroll-scrubbed, wide bands:
 * ZOOM 3D → HOLD → DOOR WORK → HARD CUT → DIALOG (hold through end of phase)
 */
const CAD_P5 = PHASES[5].start;
const CAD_P5_END = PHASES[5].end;
const CAD_3D_ZOOM_START = CAD_P5 + 0.01;
const CAD_3D_ZOOM_FULL = CAD_P5 + 0.105;
const CAD_3D_BODY_FULL = CAD_P5 + 0.125;
const CAD_3D_HOLD_END = CAD_P5 + 0.14;
const CAD_DOOR_BUILD_SCROLL_START = CAD_3D_HOLD_END;
const CAD_DOOR_BUILD_SCROLL_END = CAD_P5 + 0.22;
const CAD_DOOR_SAVED_PHASE = 1;
/** Door completes → concentric save rings + badge hold through end of phase 5. */
const CAD_SAVE_MOMENT_START = CAD_DOOR_BUILD_SCROLL_END - 0.006;
const CAD_SAVE_RING_FULL = CAD_SAVE_MOMENT_START + 0.024;
const CAD_SAVE_BADGE_START = CAD_SAVE_MOMENT_START + 0.01;
const CAD_SAVE_BADGE_FULL = CAD_SAVE_MOMENT_START + 0.04;
const CAD_SAVE_ESI_LINE_FULL = CAD_SAVE_BADGE_FULL + 0.014;
const CAD_SAVE_HOLD_END = CAD_P5_END - 0.028;

/**
 * Phase 6: break → click CAD SOFTWARE again → workspace opens → ESI→program → exact saved frame.
 */
const CAD_P6 = PHASES[6].start;
const CAD_P6_BREAK_END = CAD_P6 + 0.016;
const CAD_P6_LAUNCH_START = CAD_P6_BREAK_END;
const CAD_P6_LAUNCH_CLICK = CAD_P6 + 0.03;
const CAD_P6_OPEN_FULL = CAD_P6 + 0.046;
const CAD_P6_SYNC_START = CAD_P6 + 0.04;
const CAD_P6_SYNC_FULL = CAD_P6 + 0.064;
const CAD_P6_MODEL_START = CAD_P6 + 0.052;
const CAD_P6_MODEL_FULL = CAD_P6 + 0.074;
/** Restored CAD sits on screen before the merge beat. */
const CAD_P6_HOLD_START = CAD_P6_MODEL_FULL;
const CAD_P6_SESSION_BADGE = CAD_P6 + 0.066;
const CAD_P6_END = PHASES[6].end;
/** ESI (left) → native CAD (center) — same path as reverse sync in marketing SVG. */
const CAD_RESUME_ESI_TO_CAD_D = "M 318 520 C 398 524 508 498 600 488";
const CAD_P5_STATUS_BLEND = 0.014;
const CAR_BODY_D =
  "M 124 204 C 100 204 84 196 84 182 C 92 160 116 146 154 142 L 298 133 C 346 129 380 110 412 86 C 444 62 476 52 518 52 C 578 52 622 68 662 99 L 726 138 C 748 151 760 170 762 186 C 762 196 748 204 724 204 L 688 204 C 676 186 654 174 622 174 C 590 174 568 186 556 204 L 258 204 C 246 186 224 174 194 174 C 164 174 142 186 130 204 C 128 204 126 204 124 204 Z";
const CAR_GLASS_D = "M 410 132 C 442 88 474 74 516 74 C 562 74 604 88 642 114 L 668 132 Z";
/**
 * Driver-side door opening — only with `CarPerspectiveWire` **`doorWork`** on the fullscreen 3D stage
 * (`CadPerspectiveFocus`); not in the 4-view PERSPECTIVE cell or ortho views. Same local space as `CAR_BODY_D`.
 */
const CAR_SIDE_DOOR_OUTER_D =
  "M 352 200 L 352 122 Q 354 110 366 106 L 498 100 Q 510 104 512 116 L 516 186 Q 514 198 504 200 L 364 204 Q 354 204 352 200 Z";
const CAR_SIDE_DOOR_INNER_D = "M 364 192 L 368 118 L 492 112 L 500 180 Z";
const CAR_SIDE_DOOR_HANDLE = { x1: 412, y1: 148, x2: 452, y2: 146 };
/** Local corners for depth ribs (outer shell). */
const CAR_SIDE_DOOR_DEPTH_PTS: Array<[number, number]> = [
  [352, 200],
  [366, 106],
  [498, 100],
  [512, 186],
];
/** Loft curves — appear first; panel resolves as `--esi-sm-door-phase` advances (fullscreen 3D only). */
const CAR_SIDE_DOOR_GUIDES: { id: string; d: string }[] = [
  { id: "a", d: "M 326 130 Q 412 108 518 100" },
  { id: "b", d: "M 332 198 Q 422 186 516 174" },
  { id: "c", d: "M 354 202 Q 348 158 358 114" },
  { id: "d", d: "M 502 102 Q 512 142 520 184" },
];
const CAR_REAR_WHEEL = { x: 194, y: 204 };
const CAR_FRONT_WHEEL = { x: 622, y: 204 };
/** Side-profile wheel ellipse rx in `Car3D` — reused to align FRONT tire strips with LEFT view. */
const CAR_SIDE_WHEEL_RX = 40;
/** Side-profile wheel ellipse ry — FRONT tire **radius** matches this in viewBox (same tire cross-section as LEFT). */
const CAR_SIDE_WHEEL_RY = 16.8;
const CAR_WHEELBASE = CAR_FRONT_WHEEL.x - CAR_REAR_WHEEL.x;
/** Wheelbase baked into FRONT ortho tire spread when these wheel coords last authored (428). */
const CAR_FRONT_REF_WHEELBASE = 428;

/** LEFT (`Car3D`) roof datum → wheel centerline — FRONT ortho scales so this height matches in viewBox units. */
const CAR_SIDE_BODY_TOP_Y = 52;
const CAR_SIDE_BODY_H = CAR_FRONT_WHEEL.y - CAR_SIDE_BODY_TOP_Y;
/** FRONT paths: axle at tire centers; roof kept low to match LONG LOW LEFT silhouette (not a tall cab). */
const CAR_FRONT_AXLE_LOCAL_Y = 156;
const CAR_FRONT_ROOF_LOCAL_Y = -28;
/** Rocker / bumper paint boundary — below this, tires dominate (see bbox helpers). */
const CAR_FRONT_BOTTOM_LOCAL_Y = 156;

function carFrontOrthoScaleToSide(): number {
  return CAR_SIDE_BODY_H / (CAR_FRONT_AXLE_LOCAL_Y - CAR_FRONT_ROOF_LOCAL_Y);
}

/**
 * FRONT tires use the **same ellipse radii as `Car3D`** (rx 40 × ry 16.8 in viewBox), so they match LEFT ortho.
 * Local radii absorb `sTotal` so displayed rx = `CAR_SIDE_WHEEL_RX` × viewportScale.
 */
function carFrontTireRxLocal(viewportScale: number, sTotal: number): number {
  return (CAR_SIDE_WHEEL_RX * viewportScale) / Math.max(sTotal, 1e-6);
}

function carFrontTireRyLocal(viewportScale: number, sTotal: number): number {
  return (CAR_SIDE_WHEEL_RY * viewportScale) / Math.max(sTotal, 1e-6);
}

/** Roof → lowest geometry (tire bottom uses vertical semi-axis `ry`, same as LEFT tire section). */
function carFrontLocalYExtent(viewportScale: number, sTotal: number): { min: number; max: number } {
  const tryLocal = carFrontTireRyLocal(viewportScale, sTotal);
  const tireBottom = CAR_FRONT_AXLE_LOCAL_Y + tryLocal;
  const groundBottom = 148 + 2.8;
  return {
    min: CAR_FRONT_ROOF_LOCAL_Y,
    max: Math.max(CAR_FRONT_BOTTOM_LOCAL_Y + 8, tireBottom, groundBottom),
  };
}

function carFrontLocalXHalfExtent(viewportScale: number, sTotal: number): number {
  return CAR_FRONT_TIRE_OX + carFrontTireRxLocal(viewportScale, sTotal);
}

/** Height in viewBox units at model scale (needs viewportScale for tire bbox — use iteration in viewport). */
function carFrontOrthoTotalViewHeightForViewport(viewportScale: number): number {
  const sOrtho = carFrontOrthoScaleToSide();
  const sTotal = sOrtho * viewportScale;
  const { min, max } = carFrontLocalYExtent(viewportScale, sTotal);
  return (max - min) * sOrtho;
}

/** Width in viewBox units at model scale. */
function carFrontOrthoTotalViewWidthForViewport(viewportScale: number): number {
  const sOrtho = carFrontOrthoScaleToSide();
  const sTotal = sOrtho * viewportScale;
  return 2 * carFrontLocalXHalfExtent(viewportScale, sTotal) * sOrtho;
}

/** Padding inside FRONT clip when scaling to fill (matches perceived breathing room vs LEFT quad). */
const CAD_FRONT_CLIP_PAD = 12;
/** TOP quad clip inset — slightly tighter than FRONT ×2 so the plan fills the cell (width-limited scale). */
const CAD_TOP_CLIP_PAD = Math.max(6, CAD_FRONT_CLIP_PAD - 4);

/**
 * Uniform scale so FRONT ortho fills the FRONT cell like LEFT fills its quadrant — height usually binds first.
 */
/**
 * Viewport scale — `sViewport` affects tire radius → bbox; solve fixed point (quick converge).
 */
function carFrontViewportScale(clipW: number, clipH: number): number {
  const pad = CAD_FRONT_CLIP_PAD * 2;
  const innerW = Math.max(clipW - pad, 8);
  const innerH = Math.max(clipH - pad, 8);
  let v = 1;
  for (let i = 0; i < 8; i++) {
    const w = carFrontOrthoTotalViewWidthForViewport(v);
    const h = carFrontOrthoTotalViewHeightForViewport(v);
    const next = Math.min(innerW / Math.max(w, 1e-6), innerH / Math.max(h, 1e-6));
    if (Math.abs(next - v) < 1e-4) break;
    v = next;
  }
  return Math.max(v, 0.08);
}

/** Matches `CadStageGrid` / stage backdrop math in CAD scenes 3–6. */
const CAD_STAGE_GX = 128;
const CAD_STAGE_GY = 82;
const CAD_STAGE_GSTEP = 40;
const CAD_STAGE_TOP = 78;
const CAD_STAGE_BOT = 522;
const CAD_STAGE_GRID_V_COLS = 24;
const CAD_STAGE_GRID_H_ROWS = 11;

/** Stage backdrop grid — dashed lines only; phase 5 ties visibility to 3D geom alpha. */
function CadStageGrid({ className }: { className?: string }) {
  const gridClass = className ? `esi-sm-cad-stage-grid ${className}` : "esi-sm-cad-stage-grid";
  const gridStroke = "rgba(255,255,255,0.06)";
  return (
    <g className={gridClass} aria-hidden>
      {Array.from({ length: CAD_STAGE_GRID_V_COLS }, (_, i) => (
        <line
          key={`sg-v-${i}`}
          x1={CAD_STAGE_GX + i * CAD_STAGE_GSTEP}
          y1={CAD_STAGE_TOP}
          x2={CAD_STAGE_GX + i * CAD_STAGE_GSTEP}
          y2={CAD_STAGE_BOT}
          stroke={gridStroke}
          strokeWidth="1"
          strokeDasharray="2 6"
        />
      ))}
      {Array.from({ length: CAD_STAGE_GRID_H_ROWS }, (_, i) => (
        <line
          key={`sg-h-${i}`}
          x1={CAD_STAGE_GX}
          y1={CAD_STAGE_GY + i * CAD_STAGE_GSTEP}
          x2={CAD_STAGE_GX + CAD_STAGE_GRID_V_COLS * CAD_STAGE_GSTEP}
          y2={CAD_STAGE_GY + i * CAD_STAGE_GSTEP}
          stroke={gridStroke}
          strokeWidth="1"
          strokeDasharray="2 6"
        />
      ))}
    </g>
  );
}
/** Mid viewport (≈center of 128..1072) snapped to nearest vertical grid line → matches dot columns exactly. */
const CAD_VIEW_SPLIT_X = CAD_STAGE_GX + Math.round((600 - CAD_STAGE_GX) / CAD_STAGE_GSTEP) * CAD_STAGE_GSTEP;
/** Horizontal split snapped to staged grid horizontal (was 270, halfway between dotted horizontals). */
const CAD_VIEW_SPLIT_Y = CAD_STAGE_GY + Math.round((270 - CAD_STAGE_GY) / CAD_STAGE_GSTEP) * CAD_STAGE_GSTEP;

/**
 * Single coordinate frame for the four-view CAD sheet (shared step = one screen division everywhere).
 *
 * WORLD: **+X** forward (nose), **+Y** driver-side lateral **left** (+Y points out the driver-side in plan),
 * **+Z** up. FRONT elevation looks **−X** (into the grille); LEFT profile is −Y half-space.
 *
 * - **TOP (−Z half-space, plan):** screen +Δx = +X, screen −ΔySvg = +Y (grid lines march from `*_Axis` corner).
 * - **FRONT (−X):** horizontal tick = **+Y**, vertical tick toward roof = **+Z** (labeled YZ).
 * - **LEFT (−Y profile):** horizontal tick = **+X**, vertical tick toward roof = **+Z** (labeled XZ).
 * - **PERSPECTIVE:** triad XYZ uses the **same** world basis; lattice lines are parallel to these axes / each other.
 */
const CAD_COORD_AXIS_PAD = 14;
/** One grid division in user space — TOP / FRONT / LEFT march in lock-step; perspective uses this as XYZ step length. */
const CAD_COORD_GRID_STEP = 38;
/** Decorative triad whisker length (ortho axes + proportional match to lattice step scaling). */
const CAD_COORD_TRIAD_TICK = 44;
/** Perspective **+Y** direction on-screen (multiply by triad whisker → matches `perspAxisYTip` math). Also used by legacy sketch grid inside `CarPerspectiveWire`. */
const CAD_PERSP_AXIS_Y_SCREEN = { ux: 0.62, uy: -0.42 };

/** Bottom-left viewport (LEFT elevation); bounds follow snapped splits + stage extents. */
const CAD_QUAD_LEFT_W = CAD_VIEW_SPLIT_X - CAD_STAGE_GX;
const CAD_QUAD_LEFT_H = CAD_STAGE_BOT - CAD_VIEW_SPLIT_Y;
/**
 * Pivot target: horizontally centered in LEFT, nudged a few px away from vertical split —
 * ellipse shadow (~814 local x) pulls the right flank past CAD_VIEW_SPLIT_X if biased outward.
 */
const CAD_QUAD_LEFT_TARGET = {
  x: CAD_STAGE_GX + CAD_QUAD_LEFT_W / 2 - 8,
  y: CAD_VIEW_SPLIT_Y + CAD_QUAD_LEFT_H / 2 - 10,
};
/** Pivot in viewBox coords: wheel midline after default `Car3D` translate `(220, 195)` elsewhere in the landing story. */
const CAD_SIDE_PROFILE_PIVOT = {
  x: 220 + (CAR_REAR_WHEEL.x + CAR_FRONT_WHEEL.x) / 2,
  y: 195 + CAR_FRONT_WHEEL.y,
};

/** LEFT quad (`CadFourViewport`): tyre **contact** snaps to ortho grid horizontal through `CAD_STAGE_BOT - CAD_COORD_AXIS_PAD` (same frame as quadrant axes). */
const CAD_SHEET_LEFT_CAR_TX = 220;
const CAD_SHEET_LEFT_CAR_TY =
  CAD_STAGE_BOT -
  CAD_COORD_AXIS_PAD -
  2 * CAD_COORD_GRID_STEP -
  CAR_FRONT_WHEEL.y -
  CAR_SIDE_WHEEL_RY;

const CAD_SHEET_SIDE_PIVOT = {
  x: CAD_SHEET_LEFT_CAR_TX + (CAR_REAR_WHEEL.x + CAR_FRONT_WHEEL.x) / 2,
  y: CAD_SHEET_LEFT_CAR_TY + CAR_FRONT_WHEEL.y,
};

/**
 * Front ortho — reads as a sedan/coupe front: hood, windshield, grille, bumper, lamps, wheels.
 * Paths share one local space; outer shell wraps grille/lights (details drawn on top).
 */
/** Half-track — aligned with wheelbase (matches LEFT spacing feel without oversized stance). */
const CAR_FRONT_TIRE_OX = (CAR_WHEELBASE / CAR_FRONT_REF_WHEELBASE) * (78 + CAR_SIDE_WHEEL_RX * 0.95);
/**
 * Low, wide coupe front — shares the LEFT silhouette's height (roof→axle) and line style,
 * so the four views read as ONE car. Domed greenhouse, fender shoulders, sill at the base.
 */
const CAR_FRONT_SHELL_D =
  "M -104 150 C -118 124 -122 102 -120 80 C -118 54 -106 34 -92 24 C -82 4 -64 -16 -42 -25 Q 0 -32 42 -25 C 64 -16 82 4 92 24 C 106 34 118 54 120 80 C 122 102 118 124 104 150 Z";
/** Windshield / greenhouse glass (head-on). */
const CAR_FRONT_GLASS_D =
  "M -38 -22 Q 0 -29 38 -22 L 50 6 L 44 18 L -44 18 L -50 6 Z";
/** Shoulder / beltline across the body (glass meets sheetmetal). */
const CAR_FRONT_BELT_D = "M -96 22 C -40 28 40 28 96 22";
/** Lower air intake — a light outline, not a heavy grille block. */
const CAR_FRONT_INTAKE_D =
  "M -42 102 Q -46 98 -40 98 L 40 98 Q 46 98 42 102 L 38 122 Q 38 126 32 126 L -32 126 Q -38 126 -38 122 Z";

/** Plan (+X forward, ±Y lateral). Wheel centers ±`CAR_TOP_HALF_LEN` on X; ±`CAR_FRONT_TIRE_OX` on Y. */
const CAR_TOP_HALF_LEN = CAR_WHEELBASE / 2;
/**
 * Long-hood GT coupe plan (matches the supplied reference). Nose at +X.
 * Long hood (cowl +120 → nose +354) with louvres, trapezoid windscreen, a rounded
 * roof panel, a bubble backlight tapering rearward, and a short tail (−324).
 * Tyres hidden beneath the bodywork. Wheels stay at ±214 so it fits the viewport.
 */
const CAR_TOP_BODY_D =
  "M 354 0 C 353 -14 349 -27 340 -40 C 320 -68 288 -90 250 -101 C 206 -114 158 -123 110 -126 C 48 -129 -34 -129 -102 -126 C -168 -123 -232 -111 -278 -92 C -302 -80 -319 -45 -324 0 C -319 45 -302 80 -278 92 C -232 111 -168 123 -102 126 C -34 129 48 129 110 126 C 158 123 206 114 250 101 C 288 90 320 68 340 40 C 349 27 353 14 354 0 Z";
/** Windscreen pane — narrow at the cowl (+83), splaying out to the roof (+42). */
const CAR_TOP_WINDSHIELD_D =
  "M 83 -60 L 42 -74 C 38 -50 38 50 42 74 L 83 60 C 86 40 86 -40 83 -60 Z";
/** Solid roof panel — large rounded rectangle over the cabin. */
const CAR_TOP_ROOF_PANEL_D =
  "M 42 -74 C 0 -78 -50 -78 -88 -74 C -94 -50 -96 -25 -96 0 C -96 25 -94 50 -88 74 C -50 78 0 78 42 74 C 46 50 48 25 48 0 C 48 -25 46 -50 42 -74 Z";
/** Bubble backlight — long teardrop dome off the roof, rounded tip toward the tail. */
const CAR_TOP_BACKLIGHT_D =
  "M -88 -72 C -130 -66 -168 -50 -190 -28 C -198 -18 -202 -9 -202 0 C -202 9 -198 18 -190 28 C -168 50 -130 66 -88 72 C -84 48 -82 24 -82 0 C -82 -24 -84 -48 -88 -72 Z";
/** Side-glass strips along the roof flanks. */
const CAR_TOP_SIDE_GLASS_L = "M 42 76 C 0 80 -50 80 -86 76 L -86 86 C -50 90 0 90 42 86 Z";
const CAR_TOP_SIDE_GLASS_R = "M 42 -76 C 0 -80 -50 -80 -86 -76 L -86 -86 C -50 -90 0 -90 42 -86 Z";
/** Hood character lines fanning from the cowl out to the nose (+X). */
const CAR_TOP_CREASES = [
  "M 90 -22 Q 230 -30 338 -16",
  "M 90 22 Q 230 30 338 16",
  "M 96 -54 Q 220 -70 326 -54",
  "M 96 54 Q 220 70 326 54",
  "M 96 0 L 344 0",
];
/** Hood louvres — two slits per vent, a vent each side of the centreline. */
const CAR_TOP_VENTS: { x: number; y: number }[] = [
  { x: 181, y: -47 },
  { x: 203, y: -49 },
  { x: 181, y: 47 },
  { x: 203, y: 49 },
];
/** Swept headlight slivers in the nose corners. */
const CAR_TOP_HEADLIGHTS: { x: number; y: number }[] = [
  { x: 318, y: -48 },
  { x: 318, y: 48 },
];
/** Shoulder / fender break down each flank (nose-to-tail sweep). */
const CAR_TOP_SHOULDER_L = "M 308 84 Q 120 104 -60 96 Q -200 88 -300 54";
const CAR_TOP_SHOULDER_R = "M 308 -84 Q 120 -104 -60 -96 Q -200 -88 -300 -54";
/** Front splitter hint at the nose. */
const CAR_TOP_CHIN_D = "M 334 -16 Q 354 0 334 16";
/** Door shut lines down each flank (front + rear cut). */
const CAR_TOP_DOOR_SEAMS = [
  "M 86 96 Q 82 50 82 0 Q 82 -50 86 -96",
  "M -108 92 Q -112 46 -112 0 Q -112 -46 -108 -92",
];
/** Wing-mirror anchors at the A-pillar (cowl). */
const CAR_TOP_MIRRORS: { x: number; y: number }[] = [
  { x: 92, y: -126 },
  { x: 92, y: 126 },
];
/** Local half-extent including tires — drives TOP quad scale so nothing clips. */
function carTopPlanBBoxHalf(): { x: number; y: number } {
  const tireHalfX = CAR_TOP_HALF_LEN + CAR_SIDE_WHEEL_RX;
  const tireHalfY = CAR_FRONT_TIRE_OX + CAR_SIDE_WHEEL_RY;
  /** Arc crown sits just outside tire OD (~133); pad stays modest so TOP quad fills the frame. */
  const archHalfY = tireHalfY + 2;
  const pad = 6;
  return {
    // Body spans the full car length (nose +354 / tail −324); mirrors reach ±146.
    x: Math.max(tireHalfX, 360) + pad,
    y: Math.max(tireHalfY, archHalfY, 148) + pad,
  };
}

const RAIL_DOTS = [
  { id: "v00", label: "v00", pos: 0.08 },
  { id: "v02", label: "v02", pos: 0.24 },
  { id: "v06", label: "v06", pos: 0.42 },
  { id: "v12", label: "v12", pos: 0.68 },
  { id: "fin", label: "FIN", pos: 0.92 },
];

const PANELS = [
  {
    phase: 1,
    tag: "OPEN CAD",
    title: "You open your CAD.",
    text: "Blank screen. Hover the CAD tile. Click — your workspace opens.",
    pos: "tr",
  },
  {
    phase: 2,
    tag: "CONNECT",
    title: "CAD connects to ESI.",
    text: "Sync resolves into ESI. Every save from here lives on your timeline.",
    pos: "tl",
  },
  {
    phase: 3,
    tag: "2D DRAFT",
    title: "Lines become a car.",
    text: "Side profile traces in. Wheels stack. You are still in flat 2D CAD.",
    pos: "tl",
  },
  {
    phase: 4,
    tag: "VIEWPORT",
    title: "Four views at once.",
    text: "TOP, FRONT, LEFT, and PERSPECTIVE — one sheet before you go full 3D.",
    pos: "tl",
  },
  {
    phase: 5,
    tag: "3D · SAVE",
    title: "Door lands. ESI captures it.",
    text: "",
    pos: "tr",
  },
  {
    phase: 6,
    tag: "REOPEN",
    title: "Same file. Exact frame.",
    text: "",
    pos: "tl",
  },
  {
    phase: 7,
    tag: "TOGETHER",
    title: "Alex changed the file too.",
    text: "Keep two copies, or combine into one save with both your changes inside.",
    pos: "tl",
  },
  {
    phase: 8,
    tag: "SAVED",
    title: "Esi remembers what you picked.",
    text: "Two copies stay separate, or one save has both — either way, nothing is lost.",
    pos: "br",
  },
  {
    phase: 9,
    tag: "SHIP",
    title: "Keep shipping.",
    text: "You lock the line you chose and move forward.",
    pos: "bl",
  },
  {
    phase: 10,
    tag: "CLIENT",
    title: "The client pivots.",
    text: "They want the older direction—not the line you just shipped.",
    pos: "bl",
  },
  {
    phase: 11,
    tag: "YOUR CALL",
    title: "Trace back on ESI.",
    text: "Pick v06 to restart from the stable anchor, or stay on v12 and branch later.",
    pos: "tl",
  },
  {
    phase: 13,
    tag: "DONE",
    title: "One timeline.",
    text: "Every update, combine, and restore—recorded on the same clock.",
    pos: "br",
  },
] as const;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Panel opacity — late-story beats hide overlap during interactive gates. */
function panelOpacityVar(phase: number): string {
  switch (phase) {
    case 7:
      return "calc(var(--esi-sm-p7) * (0.15 + var(--esi-sm-wait, 0) * 0.85))";
    case 8:
      return "calc(var(--esi-sm-p8) * var(--esi-sm-choice-lock, 0))";
    case 10:
      return "calc(var(--esi-sm-p10) * (1 - var(--esi-sm-wait-pm, 0)))";
    case 11:
      return "calc(var(--esi-sm-p11) * (0.2 + var(--esi-sm-wait-pm, 0) * 0.8))";
    case 13:
      return "calc(var(--esi-sm-p13) * var(--esi-sm-pm-lock, 0))";
    default:
      return `var(--esi-sm-p${phase})`;
  }
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function smoothstep01(t: number, edge0: number, edge1: number): number {
  const x = clamp01((t - edge0) / Math.max(1e-6, edge1 - edge0));
  return x * x * (3 - 2 * x);
}

function easeOutCubic(x: number): number {
  const t = clamp01(x);
  return 1 - (1 - t) ** 3;
}

function easeOutBack(x: number): number {
  const t = clamp01(x);
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

/** Soft band for status chip crossfades (not hard on/off). */
function cadP5Band(storyP: number, bandStart: number, bandEnd: number): number {
  const rise = smoothstep01(storyP, bandStart - CAD_P5_STATUS_BLEND, bandStart + CAD_P5_STATUS_BLEND);
  const fall = 1 - smoothstep01(storyP, bandEnd - CAD_P5_STATUS_BLEND, bandEnd + CAD_P5_STATUS_BLEND);
  return clamp01(rise * fall);
}

function cadP5StatusWeights(storyP: number): [number, number, number, number] {
  const load = cadP5Band(storyP, CAD_3D_ZOOM_START, CAD_3D_BODY_FULL);
  const ready = cadP5Band(storyP, CAD_3D_BODY_FULL - CAD_P5_STATUS_BLEND * 0.5, CAD_DOOR_BUILD_SCROLL_START);
  const work = cadP5Band(storyP, CAD_DOOR_BUILD_SCROLL_START, CAD_SAVE_MOMENT_START);
  const saved =
    storyP >= CAD_SAVE_MOMENT_START && storyP < CAD_P6
      ? cadP5Band(storyP, CAD_SAVE_MOMENT_START, CAD_P6 + CAD_P5_STATUS_BLEND)
      : 0;
  return [load, ready, work, saved];
}

/** Phase 6 — break, click CAD tile, open workspace, ESI→program, reveal saved frame. */
function cadResumeChoreography(storyP: number) {
  if (storyP < CAD_P6) {
    return {
      breakA: 0,
      launchA: 0,
      openFlow: 0,
      hit: 0,
      syncA: 0,
      modelA: 0,
      badgeA: 0,
      holdA: 0,
      doorPhase: 0,
      zoom3d: 0,
      body3d: 0,
    };
  }

  const breakA =
    smoothstep01(storyP, CAD_P6, CAD_P6 + 0.006) *
    (1 - smoothstep01(storyP, CAD_P6_BREAK_END - 0.004, CAD_P6_BREAK_END));

  const launchA = smoothstep01(storyP, CAD_P6_LAUNCH_START, CAD_P6_LAUNCH_CLICK + 0.006);
  const openFlow =
    storyP >= CAD_P6_LAUNCH_CLICK
      ? easeOutCubic(clamp01((storyP - CAD_P6_LAUNCH_CLICK) / Math.max(1e-6, CAD_P6_OPEN_FULL - CAD_P6_LAUNCH_CLICK)))
      : 0;

  const launchT = clamp01((storyP - CAD_P6_LAUNCH_START) / Math.max(1e-6, CAD_P6_LAUNCH_CLICK - CAD_P6_LAUNCH_START));
  const hit = clamp01((launchT - 0.72) * 8) * (1 - clamp01((launchT - 0.92) * 10));

  const syncA =
    openFlow > 0.55 ? smoothstep01(storyP, CAD_P6_SYNC_START, CAD_P6_SYNC_FULL) * openFlow : 0;

  const modelIn = smoothstep01(storyP, CAD_P6_MODEL_START, CAD_P6_MODEL_FULL);
  const modelA = storyP >= CAD_P6_HOLD_START ? 1 : modelIn;
  const badgeA = smoothstep01(storyP, CAD_P6_SESSION_BADGE, CAD_P6_HOLD_START + 0.008);
  const holdA =
    storyP >= CAD_P6_HOLD_START
      ? 1 - smoothstep01(storyP, CAD_P6_END - 0.028, CAD_P6_END - 0.008)
      : 0;
  const showSavedState = modelA > 0.35;

  const syncFadeOut = 1 - smoothstep01(storyP, CAD_P6_HOLD_START, CAD_P6_HOLD_START + 0.012);

  return {
    breakA,
    launchA,
    openFlow,
    hit,
    syncA: syncA * syncFadeOut,
    modelA,
    badgeA,
    holdA,
    doorPhase: showSavedState ? CAD_DOOR_SAVED_PHASE : 0,
    zoom3d: showSavedState ? 1 : 0,
    body3d: modelA,
  };
}

/** Save snapshot: rings expand → badge pops → gentle dim — hold, then fade into phase 6. */
function cadSaveChoreography(storyP: number) {
  const saveOut =
    storyP < CAD_SAVE_HOLD_END
      ? 1
      : 1 - smoothstep01(storyP, CAD_SAVE_HOLD_END, CAD_P6_BREAK_END);

  const ringT =
    storyP >= CAD_SAVE_MOMENT_START
      ? easeOutCubic(
          clamp01((storyP - CAD_SAVE_MOMENT_START) / Math.max(1e-6, CAD_SAVE_RING_FULL - CAD_SAVE_MOMENT_START)),
        )
      : 0;
  const saveRing = ringT * saveOut;

  const dimT = smoothstep01(storyP, CAD_SAVE_BADGE_START, CAD_SAVE_BADGE_FULL + 0.018);
  const saveDim = dimT * saveOut * 0.42;

  const badgeT = smoothstep01(storyP, CAD_SAVE_BADGE_START, CAD_SAVE_BADGE_FULL);
  const saveBadgeAlpha = easeOutBack(badgeT) * saveOut;
  const saveBadgePop = easeOutBack(badgeT);

  const esiLineIn = smoothstep01(storyP, CAD_SAVE_BADGE_FULL, CAD_SAVE_ESI_LINE_FULL);
  const esiLineAlpha = esiLineIn * saveOut;

  return {
    saveBadgeAlpha,
    esiLineAlpha,
    perspAlpha: 1,
    saveRing,
    saveBadgePop,
    saveDim,
  };
}

/** Phase 7 — live collab ping → Alex message → branch/merge fork (one beat at a time). */
function cadCollabChoreography(storyP: number) {
  if (storyP < CAD_P7) {
    return { collabIconA: 0, collabPulseA: 0, messageA: 0, mergeUiA: 0 };
  }

  const mergeUiA = smoothstep01(storyP, CAD_P7_MERGE_UI_START, CAD_P7_MERGE_UI_FULL);
  const messageA =
    smoothstep01(storyP, CAD_P7_MESSAGE_START, CAD_P7_MESSAGE_FULL) * (1 - mergeUiA);
  const collabIconA =
    smoothstep01(storyP, CAD_P7_COLLAB_ICON_START, CAD_P7_COLLAB_ICON_FULL) *
    (1 - smoothstep01(storyP, CAD_P7_MESSAGE_START - 0.004, CAD_P7_MESSAGE_START + 0.012));
  const collabPulseA =
    collabIconA * smoothstep01(storyP, CAD_P7_COLLAB_ICON_FULL, CAD_P7_MESSAGE_START + 0.006);

  return { collabIconA, collabPulseA, messageA, mergeUiA };
}

function phaseOpacity(p: number, start: number, end: number, fade = 0.042): number {
  const a = start - fade;
  const b = end + fade;
  if (p <= a || p >= b) return 0;
  if (p < start) return clamp01((p - a) / fade);
  if (p > end) return clamp01(1 - (p - end) / fade);
  return 1;
}

function phaseLocal(p: number, start: number, end: number): number {
  return clamp01((p - start) / (end - start));
}

function Car3D({
  x = 220,
  y = 195,
  scale = 1,
  yaw = 0.42,
  wire = false,
}: {
  x?: number;
  y?: number;
  scale?: number;
  yaw?: number;
  wire?: boolean;
}) {
  void yaw;
  const uid = useId().replace(/:/g, "");
  const bodyGradId = `esi-2d-body-${uid}`;
  const glassGradId = `esi-2d-glass-${uid}`;

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <defs>
        <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={wire ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.11)"} />
          <stop offset="45%" stopColor={wire ? "rgba(255,255,255,0.03)" : "rgba(214,224,242,0.08)"} />
          <stop offset="100%" stopColor={wire ? "rgba(255,255,255,0.02)" : "rgba(164,178,204,0.07)"} />
        </linearGradient>
        <linearGradient id={glassGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(98,132,190,0.38)" />
          <stop offset="100%" stopColor="rgba(14,24,44,0.72)" />
        </linearGradient>
      </defs>
      <ellipse cx="422" cy="214" rx="392" ry="14" fill="rgba(0,0,0,0.34)" />

      <path
        d={CAR_BODY_D}
        fill={`url(#${bodyGradId})`}
        stroke="rgba(255,255,255,0.88)"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path d={CAR_GLASS_D} fill={`url(#${glassGradId})`} stroke="rgba(255,255,255,0.34)" strokeWidth="1" />
      <line x1="516" y1="74" x2="516" y2="132" stroke="rgba(255,255,255,0.18)" strokeWidth="0.9" />
      <line x1="578" y1="88" x2="578" y2="132" stroke="rgba(255,255,255,0.13)" strokeWidth="0.9" />
      <line x1="102" y1="202" x2="748" y2="202" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
      <path d="M 108 168 C 118 160 130 156 142 154" fill="none" stroke="rgba(255,255,255,0.52)" strokeWidth="1" strokeLinecap="round" />
      <path d="M 688 146 C 702 150 714 154 724 162" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="1" strokeLinecap="round" />
      <path d="M 150 202 Q 152 172 194 172 Q 236 172 238 202" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
      <path d="M 578 202 Q 580 172 622 172 Q 664 172 666 202" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />

      {[CAR_REAR_WHEEL, CAR_FRONT_WHEEL].map((w, idx) => (
        <g key={idx}>
          <ellipse
            cx={w.x}
            cy={w.y}
            rx={CAR_SIDE_WHEEL_RX}
            ry={CAR_SIDE_WHEEL_RY}
            fill="rgba(8,12,20,0.97)"
            stroke="rgba(255,255,255,0.74)"
            strokeWidth="1.65"
          />
          <ellipse cx={w.x} cy={w.y} rx="29" ry="11.8" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1" />
          <circle cx={w.x} cy={w.y} r="3.1" fill="rgba(255,255,255,0.88)" />
        </g>
      ))}
    </g>
  );
}

function CarFrontElevation({
  cx = 840,
  cy = 180,
  viewportScale = 1,
}: {
  cx?: number;
  cy?: number;
  /** Extra uniform scale so FRONT fills its clip (see `carFrontViewportScale`). */
  viewportScale?: number;
}) {
  const uid = useId().replace(/:/g, "");
  const bodyGradId = `esi-front-body-${uid}`;
  const glassGradId = `esi-front-glass-${uid}`;
  /** Model scale (roof→axle = LEFT body height) × viewport fill. */
  const sOrtho = carFrontOrthoScaleToSide();
  const sTotal = sOrtho * viewportScale;
  const tireCx = CAR_FRONT_TIRE_OX;
  const tireCy = CAR_FRONT_AXLE_LOCAL_Y;
  const tireRx = carFrontTireRxLocal(viewportScale, sTotal);
  const tireRy = carFrontTireRyLocal(viewportScale, sTotal);
  const wheelRingRx = tireRx * (29 / 40);
  const wheelRingRy = tireRy * (11.8 / CAR_SIDE_WHEEL_RY);
  const hubR = (3.1 * viewportScale) / Math.max(sTotal, 1e-6);
  const stroke = 2 / Math.max(sTotal, 0.28);
  const detail = 1.1 / Math.max(sTotal, 0.3);
  const fine = 0.7 / Math.max(sTotal, 0.3);

  return (
    <g
      transform={`translate(${cx} ${cy}) scale(${sTotal}) translate(0 ${-CAR_FRONT_AXLE_LOCAL_Y})`}
      className="esi-sm-cad-front-beat"
    >
      <defs>
        <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.11)" />
          <stop offset="45%" stopColor="rgba(214,224,242,0.08)" />
          <stop offset="100%" stopColor="rgba(164,178,204,0.07)" />
        </linearGradient>
        <linearGradient id={glassGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(98,132,190,0.34)" />
          <stop offset="100%" stopColor="rgba(14,24,44,0.6)" />
        </linearGradient>
      </defs>
      {/* Ground contact shadow — matches LEFT/PERSPECTIVE seating. */}
      <ellipse cx={0} cy={tireCy + tireRy} rx={tireCx + tireRx} ry={3} fill="rgba(0,0,0,0.3)" />
      {/* Body shell — clean wireframe, same stroke language as the side profile. */}
      <path
        d={CAR_FRONT_SHELL_D}
        fill={`url(#${bodyGradId})`}
        stroke="rgba(255,255,255,0.88)"
        strokeWidth={stroke}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Greenhouse glass. */}
      <path
        d={CAR_FRONT_GLASS_D}
        fill={`url(#${glassGradId})`}
        stroke="rgba(255,255,255,0.4)"
        strokeWidth={detail}
        strokeLinejoin="round"
      />
      {/* Shoulder / beltline. */}
      <path d={CAR_FRONT_BELT_D} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth={detail} strokeLinecap="round" />
      {/* Roof crown highlight. */}
      <path d="M -34 -24 Q 0 -30 34 -24" fill="none" stroke="rgba(255,255,255,0.24)" strokeWidth={fine} strokeLinecap="round" />
      {/* Hood centerline. */}
      <line x1={0} y1={26} x2={0} y2={96} stroke="rgba(255,255,255,0.12)" strokeWidth={fine} strokeLinecap="round" />
      {/* Headlights — angled slivers in the shoulders. */}
      <g fill="rgba(200,220,255,0.5)" stroke="rgba(255,255,255,0.5)" strokeWidth={fine}>
        <path d="M -96 40 Q -74 34 -56 40 L -58 50 Q -76 46 -94 50 Z" />
        <path d="M 96 40 Q 74 34 56 40 L 58 50 Q 76 46 94 50 Z" />
      </g>
      {/* Lower air intake — light outline. */}
      <path d={CAR_FRONT_INTAKE_D} fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.32)" strokeWidth={detail} strokeLinejoin="round" />
      {/* Front wheels — wireframe rings, same radii as the LEFT tire section. */}
      {[-tireCx, tireCx].map((ox) => (
        <g key={ox}>
          <ellipse
            cx={ox}
            cy={tireCy}
            rx={tireRx}
            ry={tireRy}
            fill="rgba(8,12,20,0.6)"
            stroke="rgba(255,255,255,0.74)"
            strokeWidth={stroke * 0.82}
          />
          <ellipse cx={ox} cy={tireCy} rx={wheelRingRx} ry={wheelRingRy} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth={fine} />
          <circle cx={ox} cy={tireCy} r={hubR} fill="rgba(255,255,255,0.88)" />
        </g>
      ))}
    </g>
  );
}

/** Orthographic plan: ground read, greenhouse, shut lines, hardware — tuned for small quad legibility. */
function CarTopPlan({ cx, cy, scale }: { cx: number; cy: number; scale: number }) {
  const uid = useId().replace(/:/g, "");
  const bodyGradId = `esi-top-body-${uid}`;
  const glassGradId = `esi-top-glass-${uid}`;
  const s = scale;
  const outline = 2.15 / Math.max(s, 0.22);
  const detail = Math.max(0.42, outline * 0.22);

  return (
    <g transform={`translate(${cx} ${cy}) scale(${s}) scale(-1, 1)`} className="esi-sm-cad-quad-top esi-sm-cad-top-plan">
      <defs>
        <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="92%" y2="78%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.11)" />
          <stop offset="38%" stopColor="rgba(218,228,246,0.08)" />
          <stop offset="100%" stopColor="rgba(148,162,192,0.07)" />
        </linearGradient>
        <linearGradient id={glassGradId} x1="40%" y1="0%" x2="60%" y2="100%">
          <stop offset="0%" stopColor="rgba(170,210,255,0.18)" />
          <stop offset="55%" stopColor="rgba(90,140,210,0.13)" />
          <stop offset="100%" stopColor="rgba(40,70,120,0.15)" />
        </linearGradient>
      </defs>
      {/* Ground pool — anchors silhouette */}
      <ellipse cx={15} cy={2} rx={330} ry={44} fill="rgba(0,0,0,0.08)" stroke="none" />
      {/* Body shell */}
      <path d={CAR_TOP_BODY_D} fill={`url(#${bodyGradId})`} stroke="none" />
      <path d={CAR_TOP_BODY_D} fill="none" stroke="rgba(255,255,255,0.36)" strokeWidth={outline * 1.05} strokeLinejoin="round" opacity={0.8} />
      <path d={CAR_TOP_BODY_D} fill="none" stroke="rgba(248,252,255,0.97)" strokeWidth={outline} strokeLinejoin="round" />
      {/* Shoulder / beltline down each flank */}
      <path d={CAR_TOP_SHOULDER_L} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={detail * 0.7} strokeLinecap="round" />
      <path d={CAR_TOP_SHOULDER_R} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={detail * 0.7} strokeLinecap="round" />
      {/* Hood character lines */}
      {CAR_TOP_CREASES.map((d, i) => (
        <path key={`c-${i}`} d={d} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth={detail * 0.85} strokeLinecap="round" />
      ))}
      {/* Hood louvres (thin slits) */}
      {CAR_TOP_VENTS.map((v, i) => (
        <rect key={`v-${i}`} x={v.x - 3} y={v.y - 12} width={6} height={24} rx={3} fill="rgba(10,14,22,0.5)" stroke="rgba(255,255,255,0.26)" strokeWidth={0.5} />
      ))}
      {/* Headlight slivers in the nose corners */}
      {CAR_TOP_HEADLIGHTS.map((h, i) => (
        <ellipse
          key={`hl-${i}`}
          cx={h.x}
          cy={h.y}
          rx={19}
          ry={8}
          fill="rgba(200,220,255,0.16)"
          stroke="rgba(255,255,255,0.34)"
          strokeWidth={0.6}
          transform={`rotate(${h.y < 0 ? -20 : 20} ${h.x} ${h.y})`}
        />
      ))}
      <path d={CAR_TOP_CHIN_D} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={detail} strokeLinecap="round" />
      {/* Door shut lines */}
      {CAR_TOP_DOOR_SEAMS.map((d, i) => (
        <path key={`d-${i}`} d={d} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={detail * 0.7} strokeDasharray="5 7" strokeLinecap="round" />
      ))}
      {/* Greenhouse — glass panes, then the solid roof panel over the centre */}
      <path d={CAR_TOP_WINDSHIELD_D} fill={`url(#${glassGradId})`} stroke="rgba(255,255,255,0.32)" strokeWidth={detail * 0.95} strokeLinejoin="round" />
      <path d={CAR_TOP_BACKLIGHT_D} fill={`url(#${glassGradId})`} stroke="rgba(255,255,255,0.3)" strokeWidth={detail * 0.9} strokeLinejoin="round" />
      <path d={CAR_TOP_SIDE_GLASS_L} fill={`url(#${glassGradId})`} stroke="rgba(255,255,255,0.2)" strokeWidth={detail * 0.6} />
      <path d={CAR_TOP_SIDE_GLASS_R} fill={`url(#${glassGradId})`} stroke="rgba(255,255,255,0.2)" strokeWidth={detail * 0.6} />
      <path d={CAR_TOP_ROOF_PANEL_D} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={detail * 1.2} strokeLinejoin="round" />
      {/* Sunroof hint on the roof */}
      <ellipse cx={-24} cy={0} rx={8} ry={11} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={0.5} />
      {/* Wing mirrors at the A-pillar */}
      {CAR_TOP_MIRRORS.map((m, i) => {
        const out = m.y < 0 ? -16 : 16;
        return (
          <path
            key={`m-${i}`}
            d={`M ${m.x - 10} ${m.y} Q ${m.x - 2} ${m.y + out} ${m.x + 12} ${m.y + out} Q ${m.x + 18} ${m.y + out * 0.55} ${m.x + 13} ${m.y} Z`}
            fill="rgba(18,24,38,0.7)"
            stroke="rgba(255,255,255,0.38)"
            strokeWidth={0.6}
          />
        );
      })}
      {/* Centerline + nose/tail markers */}
      <circle cx={354} cy={0} r={1.9} fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.28)" strokeWidth={0.32} />
      <circle cx={-324} cy={0} r={1.5} fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" strokeWidth={0.28} />
      <line x1={-324} y1={0} x2={354} y2={0} stroke="rgba(255,255,255,0.08)" strokeWidth={detail * 0.7} strokeDasharray="8 7" strokeLinecap="round" />
    </g>
  );
}

/** How many perspective-grid Y steps the wireframe extrudes (far = near + this × perspVecY in screen space). */
const PERSP_CAR_EXTRUDE_GRID_STEPS = 2;

/**
 * Maps LEFT-profile local (lx, ly) to screen: anchor + ((lx−rx)/step)·vX·s + ((rz−ly)/step)·vZ·s
 * (world X along car length, Z up = −local y toward roof; Y = extrusion added separately in screen px).
 */
function perspSideProfileMatrix(
  anchor: { x: number; y: number },
  rx: number,
  rz: number,
  s: number,
  step: number,
  vX: { x: number; y: number },
  vZ: { x: number; y: number },
): { a: number; b: number; c: number; d: number; e: number; f: number } {
  const inv = Math.max(step, 1e-6);
  const a = (vX.x * s) / inv;
  const b = (vX.y * s) / inv;
  const c = (-vZ.x * s) / inv;
  const d = (-vZ.y * s) / inv;
  const e = anchor.x - a * rx - c * rz;
  const f = anchor.y - b * rx - d * rz;
  return { a, b, c, d, e, f };
}

function perspAffinePoint(m: { a: number; b: number; c: number; d: number; e: number; f: number }, lx: number, ly: number) {
  return { x: m.a * lx + m.c * ly + m.e, y: m.b * lx + m.d * ly + m.f };
}

function CarPerspectiveWire({
  showGrid = true,
  showAxes = true,
  showCar = true,
  axisViewport,
  axisStep = CAD_COORD_GRID_STEP,
  axisLen = CAD_COORD_TRIAD_TICK,
  stageOverride,
  depthOverride,
  carAffine,
  doorWork = false,
}: {
  showGrid?: boolean;
  showAxes?: boolean;
  showCar?: boolean;
  axisViewport?: { x: number; y: number };
  axisStep?: number;
  axisLen?: number;
  stageOverride?: { x: number; y: number; s: number };
  depthOverride?: { x: number; y: number };
  /** When set (CAD sheet), profile uses same vX/vZ as the perspective lattice; extrusion is pure +Y in screen px. */
  carAffine?: { a: number; b: number; c: number; d: number; e: number; f: number; extrudeX: number; extrudeY: number };
  /** Door construction overlay — only for the dedicated fullscreen 3D stage (`CadPerspectiveFocus`), not the sheet viewport. */
  doorWork?: boolean;
}) {
  const depth = depthOverride ?? { x: 56, y: -38 };
  const stage = stageOverride ?? { x: 636, y: 382, s: 0.53 };
  const nearY = CAR_FRONT_WHEEL.y;
  const farWheelRx = CAR_SIDE_WHEEL_RX * 0.86;
  const farWheelRy = CAR_SIDE_WHEEL_RY * 0.86;

  const linkPts: Array<[number, number]> = [
    [724, 204],
    [518, 52],
    [662, 99],
  ];
  /** Perspective XY plane from a single local origin (aligned to shared viewport axis anchor). */
  const perspOrigin = axisViewport
    ? {
        x: (axisViewport.x - stage.x) / stage.s,
        y: (axisViewport.y - stage.y) / stage.s,
      }
    : { x: 112, y: 252 };
  const perspX = { x: axisStep, y: 0 };
  const perspY = { x: axisStep * CAD_PERSP_AXIS_Y_SCREEN.ux, y: axisStep * CAD_PERSP_AXIS_Y_SCREEN.uy };
  const xCount = 7;
  const yCount = 4;

  const mStr = carAffine
    ? `${carAffine.a} ${carAffine.b} ${carAffine.c} ${carAffine.d} ${carAffine.e} ${carAffine.f}`
    : "";
  const linkScreen = carAffine
    ? linkPts.map(([lx, ly]) => {
        const p0 = perspAffinePoint(carAffine, lx, ly);
        return { x1: p0.x, y1: p0.y, x2: p0.x + carAffine.extrudeX, y2: p0.y + carAffine.extrudeY };
      })
    : null;
  const doorLinkScreen =
    carAffine && doorWork
      ? CAR_SIDE_DOOR_DEPTH_PTS.map(([lx, ly]) => {
          const p0 = perspAffinePoint(carAffine, lx, ly);
          return { x1: p0.x, y1: p0.y, x2: p0.x + carAffine.extrudeX, y2: p0.y + carAffine.extrudeY };
        })
      : null;

  return (
    <g transform={carAffine ? undefined : `translate(${stage.x} ${stage.y}) scale(${stage.s})`}>
      {showGrid && Array.from({ length: xCount + 1 }, (_, i) => i).map((i) => {
        const nx = perspOrigin.x + perspX.x * i;
        const ny = perspOrigin.y + perspX.y * i;
        const fx = nx + perspY.x * yCount;
        const fy = ny + perspY.y * yCount;
        return (
          <line
            key={`pg-col-${i}`}
            className={`esi-sm-draw esi-sm-draw--morph-link esi-sm-cad-grid-line ${i % 3 === 0 ? "esi-sm-cad-grid-line--major" : ""}`}
            pathLength={1}
            x1={nx}
            y1={ny}
            x2={fx}
            y2={fy}
            stroke="rgba(174,196,232,0.24)"
            strokeWidth="0.72"
            strokeDasharray="4 7"
          />
        );
      })}
      {showGrid && Array.from({ length: yCount + 1 }, (_, i) => i).map((i) => {
        const lx = perspOrigin.x + perspY.x * i;
        const ly = perspOrigin.y + perspY.y * i;
        const rx = lx + perspX.x * xCount;
        const ry = ly + perspX.y * xCount;
        return (
          <line
            key={`pg-row-${i}`}
            className={`esi-sm-draw esi-sm-draw--morph-link esi-sm-cad-grid-line ${i % 2 === 0 ? "esi-sm-cad-grid-line--major" : ""}`}
            pathLength={1}
            x1={lx}
            y1={ly}
            x2={rx}
            y2={ry}
            stroke="rgba(164,188,226,0.2)"
            strokeWidth={i === 0 ? "0.86" : "0.68"}
            strokeDasharray={i === 0 ? "5 6" : "3 8"}
          />
        );
      })}
      {showCar && carAffine && (
        <>
          <g transform={`matrix(${mStr})`}>
            <ellipse cx={430} cy={nearY + 14} rx={336} ry={12} fill="rgba(0,0,0,0.14)" />
            <path
              className="esi-sm-draw esi-sm-draw--morph-near"
              pathLength={1}
              d={CAR_BODY_D}
              fill="rgba(96,120,166,0.03)"
              stroke="rgba(248,252,255,0.94)"
              strokeWidth="1.32"
            />
            <path
              className="esi-sm-draw esi-sm-draw--morph-near"
              pathLength={1}
              d={CAR_GLASS_D}
              fill="none"
              stroke="rgba(218,232,255,0.62)"
              strokeWidth="1"
            />
            <ellipse
              className="esi-sm-draw esi-sm-draw--morph-near"
              pathLength={1}
              cx={CAR_REAR_WHEEL.x}
              cy={CAR_REAR_WHEEL.y}
              rx={CAR_SIDE_WHEEL_RX}
              ry={CAR_SIDE_WHEEL_RY}
              fill="none"
              stroke="rgba(236,244,255,0.68)"
              strokeWidth="1.02"
            />
            <ellipse
              className="esi-sm-draw esi-sm-draw--morph-near"
              pathLength={1}
              cx={CAR_FRONT_WHEEL.x}
              cy={CAR_FRONT_WHEEL.y}
              rx={CAR_SIDE_WHEEL_RX}
              ry={CAR_SIDE_WHEEL_RY}
              fill="none"
              stroke="rgba(236,244,255,0.68)"
              strokeWidth="1.02"
            />
            <ellipse cx={CAR_REAR_WHEEL.x} cy={CAR_REAR_WHEEL.y} rx={CAR_SIDE_WHEEL_RX * 0.56} ry={CAR_SIDE_WHEEL_RY * 0.56} fill="none" stroke="rgba(214,228,252,0.32)" strokeWidth="0.64" />
            <ellipse cx={CAR_FRONT_WHEEL.x} cy={CAR_FRONT_WHEEL.y} rx={CAR_SIDE_WHEEL_RX * 0.56} ry={CAR_SIDE_WHEEL_RY * 0.56} fill="none" stroke="rgba(214,228,252,0.32)" strokeWidth="0.64" />
            {doorWork && (
              <g className="esi-sm-cad-door-work">
                <g className="esi-sm-cad-door-guides" aria-hidden>
                  {CAR_SIDE_DOOR_GUIDES.map(({ id, d }) => (
                    <path
                      key={id}
                      className={`esi-sm-cad-door-guide esi-sm-cad-door-guide--${id}`}
                      pathLength={1}
                      d={d}
                      fill="none"
                      stroke="rgba(168,236,200,0.78)"
                      strokeWidth="0.65"
                      strokeLinecap="round"
                    />
                  ))}
                </g>
                <g className="esi-sm-cad-door-panel-near">
                  <path
                    pathLength={1}
                    d={CAR_SIDE_DOOR_OUTER_D}
                    fill="rgba(96,190,130,0.07)"
                    stroke="rgba(172,246,196,0.9)"
                    strokeWidth="0.92"
                    strokeLinejoin="round"
                  />
                  <path
                    pathLength={1}
                    d={CAR_SIDE_DOOR_INNER_D}
                    fill="none"
                    stroke="rgba(148,228,176,0.58)"
                    strokeWidth="0.52"
                    strokeLinejoin="round"
                  />
                  <line
                    className="esi-sm-cad-door-handle"
                    x1={CAR_SIDE_DOOR_HANDLE.x1}
                    y1={CAR_SIDE_DOOR_HANDLE.y1}
                    x2={CAR_SIDE_DOOR_HANDLE.x2}
                    y2={CAR_SIDE_DOOR_HANDLE.y2}
                    stroke="rgba(186,252,210,0.78)"
                    strokeWidth="0.55"
                    strokeLinecap="round"
                  />
                </g>
              </g>
            )}
          </g>
          <g transform={`translate(${carAffine.extrudeX} ${carAffine.extrudeY}) matrix(${mStr})`}>
            <path
              className="esi-sm-draw esi-sm-draw--morph-far"
              pathLength={1}
              d={CAR_BODY_D}
              fill="none"
              stroke="rgba(170,192,226,0.16)"
              strokeWidth="0.68"
            />
            <path
              className="esi-sm-draw esi-sm-draw--morph-far"
              pathLength={1}
              d={CAR_GLASS_D}
              fill="none"
              stroke="rgba(154,178,218,0.14)"
              strokeWidth="0.62"
            />
            <ellipse
              className="esi-sm-draw esi-sm-draw--morph-far"
              pathLength={1}
              cx={CAR_REAR_WHEEL.x}
              cy={CAR_REAR_WHEEL.y}
              rx={farWheelRx}
              ry={farWheelRy}
              fill="none"
              stroke="rgba(166,188,224,0.14)"
              strokeWidth="0.58"
            />
            <ellipse
              className="esi-sm-draw esi-sm-draw--morph-far"
              pathLength={1}
              cx={CAR_FRONT_WHEEL.x}
              cy={CAR_FRONT_WHEEL.y}
              rx={farWheelRx}
              ry={farWheelRy}
              fill="none"
              stroke="rgba(166,188,224,0.14)"
              strokeWidth="0.58"
            />
            {doorWork && (
              <g className="esi-sm-cad-door-work">
                <g className="esi-sm-cad-door-guides-far" aria-hidden>
                  {CAR_SIDE_DOOR_GUIDES.map(({ id, d }) => (
                    <path
                      key={`f-${id}`}
                      className={`esi-sm-cad-door-guide esi-sm-cad-door-guide--${id} esi-sm-cad-door-guide--far`}
                      pathLength={1}
                      d={d}
                      fill="none"
                      stroke="rgba(130,200,155,0.35)"
                      strokeWidth="0.55"
                      strokeLinecap="round"
                    />
                  ))}
                </g>
                <g className="esi-sm-cad-door-panel-far">
                  <path
                    pathLength={1}
                    d={CAR_SIDE_DOOR_OUTER_D}
                    fill="none"
                    stroke="rgba(120,200,150,0.22)"
                    strokeWidth="0.62"
                    strokeLinejoin="round"
                  />
                  <path
                    pathLength={1}
                    d={CAR_SIDE_DOOR_INNER_D}
                    fill="none"
                    stroke="rgba(100,180,130,0.18)"
                    strokeWidth="0.45"
                    strokeLinejoin="round"
                  />
                </g>
              </g>
            )}
          </g>
          {linkScreen?.map((seg, i) => (
            <line
              key={i}
              className="esi-sm-draw esi-sm-draw--morph-link"
              pathLength={1}
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              stroke="rgba(186,206,238,0.2)"
              strokeWidth="0.66"
            />
          ))}
          {doorWork &&
            doorLinkScreen?.map((seg, i) => (
              <line
                key={`door-d-${i}`}
                className="esi-sm-cad-door-depth"
                pathLength={1}
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke="rgba(148,220,175,0.35)"
                strokeWidth="0.58"
                strokeDasharray="1 1"
              />
            ))}
        </>
      )}
      {showCar && !carAffine && (
        <>
          <ellipse cx={430} cy={nearY + 14} rx={336} ry={12} fill="rgba(0,0,0,0.14)" />
          <path
            className="esi-sm-draw esi-sm-draw--morph-near"
            pathLength={1}
            d={CAR_BODY_D}
            fill="rgba(96,120,166,0.03)"
            stroke="rgba(248,252,255,0.94)"
            strokeWidth="1.32"
          />
          <path
            className="esi-sm-draw esi-sm-draw--morph-far"
            pathLength={1}
            d={CAR_BODY_D}
            transform={`translate(${depth.x} ${depth.y})`}
            fill="none"
            stroke="rgba(170,192,226,0.16)"
            strokeWidth="0.68"
          />
          <path
            className="esi-sm-draw esi-sm-draw--morph-near"
            pathLength={1}
            d={CAR_GLASS_D}
            fill="none"
            stroke="rgba(218,232,255,0.62)"
            strokeWidth="1"
          />
          <path
            className="esi-sm-draw esi-sm-draw--morph-far"
            pathLength={1}
            d={CAR_GLASS_D}
            transform={`translate(${depth.x} ${depth.y})`}
            fill="none"
            stroke="rgba(154,178,218,0.14)"
            strokeWidth="0.62"
          />
          {linkPts.map(([x, y], i) => (
            <line
              key={i}
              className="esi-sm-draw esi-sm-draw--morph-link"
              pathLength={1}
              x1={x}
              y1={y}
              x2={x + depth.x}
              y2={y + depth.y}
              stroke="rgba(186,206,238,0.2)"
              strokeWidth="0.66"
            />
          ))}
          <ellipse
            className="esi-sm-draw esi-sm-draw--morph-near"
            pathLength={1}
            cx={CAR_REAR_WHEEL.x}
            cy={CAR_REAR_WHEEL.y}
            rx={CAR_SIDE_WHEEL_RX}
            ry={CAR_SIDE_WHEEL_RY}
            fill="none"
            stroke="rgba(236,244,255,0.68)"
            strokeWidth="1.02"
          />
          <ellipse
            className="esi-sm-draw esi-sm-draw--morph-near"
            pathLength={1}
            cx={CAR_FRONT_WHEEL.x}
            cy={CAR_FRONT_WHEEL.y}
            rx={CAR_SIDE_WHEEL_RX}
            ry={CAR_SIDE_WHEEL_RY}
            fill="none"
            stroke="rgba(236,244,255,0.68)"
            strokeWidth="1.02"
          />
          <ellipse
            className="esi-sm-draw esi-sm-draw--morph-far"
            pathLength={1}
            cx={CAR_REAR_WHEEL.x + depth.x}
            cy={CAR_REAR_WHEEL.y + depth.y}
            rx={farWheelRx}
            ry={farWheelRy}
            fill="none"
            stroke="rgba(166,188,224,0.14)"
            strokeWidth="0.58"
          />
          <ellipse
            className="esi-sm-draw esi-sm-draw--morph-far"
            pathLength={1}
            cx={CAR_FRONT_WHEEL.x + depth.x}
            cy={CAR_FRONT_WHEEL.y + depth.y}
            rx={farWheelRx}
            ry={farWheelRy}
            fill="none"
            stroke="rgba(166,188,224,0.14)"
            strokeWidth="0.58"
          />
          <ellipse cx={CAR_REAR_WHEEL.x} cy={CAR_REAR_WHEEL.y} rx={CAR_SIDE_WHEEL_RX * 0.56} ry={CAR_SIDE_WHEEL_RY * 0.56} fill="none" stroke="rgba(214,228,252,0.32)" strokeWidth="0.64" />
          <ellipse cx={CAR_FRONT_WHEEL.x} cy={CAR_FRONT_WHEEL.y} rx={CAR_SIDE_WHEEL_RX * 0.56} ry={CAR_SIDE_WHEEL_RY * 0.56} fill="none" stroke="rgba(214,228,252,0.32)" strokeWidth="0.64" />
        </>
      )}
      {/* Perspective triad: X (car length), Y (depth), Z (up). */}
      {showAxes && (
        <g className="esi-sm-cad-axis-triad">
          <line className="esi-sm-cad-axis-x" x1={perspOrigin.x} y1={perspOrigin.y} x2={perspOrigin.x + axisLen} y2={perspOrigin.y} />
          <line
            className="esi-sm-cad-axis-y"
            x1={perspOrigin.x}
            y1={perspOrigin.y}
            x2={perspOrigin.x + axisLen * CAD_PERSP_AXIS_Y_SCREEN.ux}
            y2={perspOrigin.y + axisLen * CAD_PERSP_AXIS_Y_SCREEN.uy}
          />
          <line className="esi-sm-cad-axis-z" x1={perspOrigin.x} y1={perspOrigin.y} x2={perspOrigin.x} y2={perspOrigin.y - axisLen} />
          <circle cx={perspOrigin.x} cy={perspOrigin.y} r={2.2} />
          <text className="esi-sm-cad-axis-x" x={perspOrigin.x + axisLen + 6} y={perspOrigin.y + 2}>X</text>
          <text
            className="esi-sm-cad-axis-y"
            x={perspOrigin.x + axisLen * CAD_PERSP_AXIS_Y_SCREEN.ux + 5}
            y={perspOrigin.y + axisLen * CAD_PERSP_AXIS_Y_SCREEN.uy - 3}
          >
            Y
          </text>
          <text className="esi-sm-cad-axis-z" x={perspOrigin.x - 5} y={perspOrigin.y - axisLen - 6}>Z</text>
          <text x={perspOrigin.x + 8} y={perspOrigin.y - axisLen - 18}>XYZ</text>
        </g>
      )}
    </g>
  );
}

function CadFourViewport() {
  const frontClipId = useId().replace(/:/g, "");
  const topClipId = useId().replace(/:/g, "");
  const perspClipId = useId().replace(/:/g, "");
  const leftClipId = useId().replace(/:/g, "");
  const moveX = CAD_QUAD_LEFT_TARGET.x - CAD_SHEET_SIDE_PIVOT.x;
  const moveY = CAD_QUAD_LEFT_TARGET.y - CAD_SHEET_SIDE_PIVOT.y;
  const clipTopW = CAD_VIEW_SPLIT_X - CAD_STAGE_GX;
  const clipTopH = CAD_VIEW_SPLIT_Y - CAD_STAGE_TOP;
  const topPad = CAD_TOP_CLIP_PAD * 2;
  const { x: topHalfW, y: topHalfH } = carTopPlanBBoxHalf();
  const topBBoxW = topHalfW * 2;
  const topBBoxH = topHalfH * 2;
  const topScale = Math.min((clipTopW - topPad) / topBBoxW, (clipTopH - topPad) / topBBoxH);
  const topCx = CAD_STAGE_GX + clipTopW / 2;
  const topCy = CAD_STAGE_TOP + clipTopH / 2;
  const clipFrontW = 1072 - CAD_VIEW_SPLIT_X - 1;
  const clipFrontH = CAD_VIEW_SPLIT_Y - CAD_STAGE_TOP;
  const clipPerspW = clipFrontW;
  const clipPerspH = CAD_STAGE_BOT - CAD_VIEW_SPLIT_Y;
  const clipLeftW = CAD_VIEW_SPLIT_X - CAD_STAGE_GX;
  const clipLeftH = CAD_STAGE_BOT - CAD_VIEW_SPLIT_Y;
  const frontCx = CAD_VIEW_SPLIT_X + clipFrontW / 2;
  const axisPad = CAD_COORD_AXIS_PAD;
  const orthoStep = CAD_COORD_GRID_STEP;
  const axisLen = CAD_COORD_TRIAD_TICK;
  const topAxis = { x: CAD_STAGE_GX + axisPad, y: CAD_VIEW_SPLIT_Y - axisPad };
  const frontAxis = { x: CAD_VIEW_SPLIT_X + axisPad, y: CAD_VIEW_SPLIT_Y - axisPad };
  const leftAxis = { x: CAD_STAGE_GX + axisPad, y: CAD_STAGE_BOT - axisPad };
  const perspAxis = { x: CAD_VIEW_SPLIT_X + axisPad, y: CAD_STAGE_BOT - axisPad };
  const topCols = Math.floor((CAD_VIEW_SPLIT_X - axisPad - topAxis.x) / orthoStep);
  const topRows = Math.floor((topAxis.y - (CAD_STAGE_TOP + axisPad)) / orthoStep);
  const frontCols = Math.floor((1072 - axisPad - frontAxis.x) / orthoStep);
  const frontRows = Math.floor((frontAxis.y - (CAD_STAGE_TOP + axisPad)) / orthoStep);
  const leftCols = Math.floor((CAD_VIEW_SPLIT_X - axisPad - leftAxis.x) / orthoStep);
  const leftRows = Math.floor((leftAxis.y - (CAD_VIEW_SPLIT_Y + axisPad)) / orthoStep);
  const perspAxisXTip = { x: perspAxis.x + axisLen, y: perspAxis.y };
  const perspAxisYTip = {
    x: perspAxis.x + axisLen * CAD_PERSP_AXIS_Y_SCREEN.ux,
    y: perspAxis.y + axisLen * CAD_PERSP_AXIS_Y_SCREEN.uy,
  };
  const perspAxisZTip = { x: perspAxis.x, y: perspAxis.y - axisLen };
  const perspVecX = {
    x: (perspAxisXTip.x - perspAxis.x) * (orthoStep / axisLen),
    y: (perspAxisXTip.y - perspAxis.y) * (orthoStep / axisLen),
  };
  const perspVecY = {
    x: (perspAxisYTip.x - perspAxis.x) * (orthoStep / axisLen),
    y: (perspAxisYTip.y - perspAxis.y) * (orthoStep / axisLen),
  };
  const perspVecZ = {
    x: (perspAxisZTip.x - perspAxis.x) * (orthoStep / axisLen),
    y: (perspAxisZTip.y - perspAxis.y) * (orthoStep / axisLen),
  };
  const perspRightBound = 1072 - axisPad;
  const perspTopBound = CAD_VIEW_SPLIT_Y + axisPad;
  const perspRows = Math.max(
    1,
    Math.floor(
      Math.min(
        (perspRightBound - perspAxis.x) / Math.max(perspVecY.x, 1e-6),
        (perspAxis.y - perspTopBound) / Math.max(-perspVecY.y, 1e-6),
      ),
    ),
  );
  const perspCols = Math.max(
    2,
    Math.floor((perspRightBound - perspAxis.x - perspVecY.x * perspRows) / Math.max(perspVecX.x, 1e-6)),
  );
  const perspPt = (ix: number, iy: number) => ({
    x: perspAxis.x + perspVecX.x * ix + perspVecY.x * iy,
    y: perspAxis.y + perspVecX.y * ix + perspVecY.y * iy,
  });
  const perspP3 = (ix: number, iy: number, iz: number) => ({
    x: perspAxis.x + perspVecX.x * ix + perspVecY.x * iy + perspVecZ.x * iz,
    y: perspAxis.y + perspVecX.y * ix + perspVecY.y * iy + perspVecZ.y * iz,
  });
  const perspCarAnchor = perspPt(1, 1);
  const perspCarScale = 0.53;
  const perspCarM = perspSideProfileMatrix(
    perspCarAnchor,
    CAR_REAR_WHEEL.x,
    CAR_REAR_WHEEL.y,
    perspCarScale,
    orthoStep,
    perspVecX,
    perspVecZ,
  );
  const perspCarAffine = {
    ...perspCarM,
    extrudeX: PERSP_CAR_EXTRUDE_GRID_STEPS * perspVecY.x,
    extrudeY: PERSP_CAR_EXTRUDE_GRID_STEPS * perspVecY.y,
  };
  const perspZLevels = Math.max(
    1,
    Math.min(4, Math.floor((perspAxis.y - perspTopBound) / Math.max(orthoStep, 1e-6))),
  );
  const sViewport = carFrontViewportScale(clipFrontW, clipFrontH);
  const sOrtho = carFrontOrthoScaleToSide();
  const sTotal = sOrtho * sViewport;
  /** Center full bbox (roof → tire bottom) — must match width/height used for `carFrontViewportScale`. */
  const { min: yLo, max: yHi } = carFrontLocalYExtent(sViewport, sOrtho * sViewport);
  const yMidLocal = (yLo + yHi) / 2;
  const frontCy =
    CAD_STAGE_TOP +
    clipFrontH / 2 -
    (yMidLocal - CAR_FRONT_AXLE_LOCAL_Y) * sTotal;

  return (
    <g className="esi-sm-cad-quad">
      <defs>
        <clipPath id={topClipId} clipPathUnits="userSpaceOnUse">
          <rect x={CAD_STAGE_GX + 0.75} y={CAD_STAGE_TOP} width={clipTopW - 1} height={clipTopH} />
        </clipPath>
        <clipPath id={frontClipId} clipPathUnits="userSpaceOnUse">
          <rect x={CAD_VIEW_SPLIT_X + 0.75} y={CAD_STAGE_TOP} width={clipFrontW} height={clipFrontH} />
        </clipPath>
        <clipPath id={perspClipId} clipPathUnits="userSpaceOnUse">
          <rect x={CAD_VIEW_SPLIT_X + 0.75} y={CAD_VIEW_SPLIT_Y} width={clipPerspW} height={clipPerspH} />
        </clipPath>
        <clipPath id={leftClipId} clipPathUnits="userSpaceOnUse">
          <rect x={CAD_STAGE_GX + 0.75} y={CAD_VIEW_SPLIT_Y} width={clipLeftW - 1} height={clipLeftH} />
        </clipPath>
      </defs>
      {/* Origin corners + `CAD_COORD_GRID_STEP` match the stage dot grid (`CAD_STAGE_GX`, `CAD_VIEW_SPLIT_*`); see `CAD_COORD_*` world-frame note. */}
      <line className="esi-sm-cad-quad-split" x1={CAD_VIEW_SPLIT_X} y1={CAD_STAGE_TOP} x2={CAD_VIEW_SPLIT_X} y2={CAD_STAGE_BOT} />
      <line className="esi-sm-cad-quad-split" x1={CAD_STAGE_GX} y1={CAD_VIEW_SPLIT_Y} x2={1072} y2={CAD_VIEW_SPLIT_Y} />

      <g clipPath={`url(#${topClipId})`}>
        <g className="esi-sm-cad-plane-grid">
          {Array.from({ length: topCols + 1 }, (_, i) => (
            <line
              className={`esi-sm-cad-grid-line ${i % 2 === 0 ? "esi-sm-cad-grid-line--major" : ""}`}
              key={`tgx-${i}`}
              x1={topAxis.x + i * orthoStep}
              y1={topAxis.y}
              x2={topAxis.x + i * orthoStep}
              y2={topAxis.y - topRows * orthoStep}
            />
          ))}
          {Array.from({ length: topRows + 1 }, (_, i) => (
            <line
              className={`esi-sm-cad-grid-line ${i % 2 === 0 ? "esi-sm-cad-grid-line--major" : ""}`}
              key={`tgy-${i}`}
              x1={topAxis.x}
              y1={topAxis.y - i * orthoStep}
              x2={topAxis.x + topCols * orthoStep}
              y2={topAxis.y - i * orthoStep}
            />
          ))}
        </g>
        <CarTopPlan cx={topCx} cy={topCy} scale={topScale} />
        <g className="esi-sm-cad-axis-ortho">
          <line className="esi-sm-cad-axis-x" x1={topAxis.x} y1={topAxis.y} x2={topAxis.x + axisLen} y2={topAxis.y} />
          <line className="esi-sm-cad-axis-y" x1={topAxis.x} y1={topAxis.y} x2={topAxis.x} y2={topAxis.y - axisLen} />
          <circle cx={topAxis.x} cy={topAxis.y} r={1.8} />
          <text className="esi-sm-cad-axis-x" x={topAxis.x + axisLen + 6} y={topAxis.y + 2}>X</text>
          <text className="esi-sm-cad-axis-y" x={topAxis.x - 8} y={topAxis.y - axisLen - 6}>Y</text>
          <text x={topAxis.x + 10} y={topAxis.y - axisLen - 20}>XY</text>
        </g>
      </g>

      <g clipPath={`url(#${leftClipId})`}>
        <g className="esi-sm-cad-quad-left">
          <g className="esi-sm-cad-plane-grid">
            {Array.from({ length: leftCols + 1 }, (_, i) => (
              <line
                className={`esi-sm-cad-grid-line ${i % 2 === 0 ? "esi-sm-cad-grid-line--major" : ""}`}
                key={`lgx-${i}`}
                x1={leftAxis.x + i * orthoStep}
                y1={leftAxis.y}
                x2={leftAxis.x + i * orthoStep}
                y2={leftAxis.y - leftRows * orthoStep}
              />
            ))}
            {Array.from({ length: leftRows + 1 }, (_, i) => (
              <line
                className={`esi-sm-cad-grid-line ${i % 2 === 0 ? "esi-sm-cad-grid-line--major" : ""}`}
                key={`lgy-${i}`}
                x1={leftAxis.x}
                y1={leftAxis.y - i * orthoStep}
                x2={leftAxis.x + leftCols * orthoStep}
                y2={leftAxis.y - i * orthoStep}
              />
            ))}
          </g>
          <g className="esi-sm-cad-axis-ortho">
            <line className="esi-sm-cad-axis-x" x1={leftAxis.x} y1={leftAxis.y} x2={leftAxis.x + axisLen} y2={leftAxis.y} />
            <line className="esi-sm-cad-axis-z" x1={leftAxis.x} y1={leftAxis.y} x2={leftAxis.x} y2={leftAxis.y - axisLen} />
            <circle cx={leftAxis.x} cy={leftAxis.y} r={1.8} />
            <text className="esi-sm-cad-axis-x" x={leftAxis.x + axisLen + 6} y={leftAxis.y + 2}>X</text>
            <text className="esi-sm-cad-axis-z" x={leftAxis.x - 8} y={leftAxis.y - axisLen - 6}>Z</text>
            <text x={leftAxis.x + 10} y={leftAxis.y - axisLen - 20}>XZ</text>
          </g>
        </g>
        <g
          className="esi-sm-cad-quad-moving"
          style={
            {
              transformBox: "view-box",
              transformOrigin: `${CAD_SHEET_SIDE_PIVOT.x}px ${CAD_SHEET_SIDE_PIVOT.y}px`,
              ["--cad-move-dx"]: String(moveX),
              ["--cad-move-dy"]: String(moveY),
            } as CSSProperties
          }
        >
          <Car3D x={CAD_SHEET_LEFT_CAR_TX} y={CAD_SHEET_LEFT_CAR_TY} />
        </g>
      </g>
      <g clipPath={`url(#${frontClipId})`}>
        <g className="esi-sm-cad-plane-grid">
          {Array.from({ length: frontCols + 1 }, (_, i) => (
            <line
              className={`esi-sm-cad-grid-line ${i % 2 === 0 ? "esi-sm-cad-grid-line--major" : ""}`}
              key={`fgx-${i}`}
              x1={frontAxis.x + i * orthoStep}
              y1={frontAxis.y}
              x2={frontAxis.x + i * orthoStep}
              y2={frontAxis.y - frontRows * orthoStep}
            />
          ))}
          {Array.from({ length: frontRows + 1 }, (_, i) => (
            <line
              className={`esi-sm-cad-grid-line ${i % 2 === 0 ? "esi-sm-cad-grid-line--major" : ""}`}
              key={`fgy-${i}`}
              x1={frontAxis.x}
              y1={frontAxis.y - i * orthoStep}
              x2={frontAxis.x + frontCols * orthoStep}
              y2={frontAxis.y - i * orthoStep}
            />
          ))}
        </g>
        <CarFrontElevation cx={frontCx} cy={frontCy} viewportScale={sViewport} />
        <g className="esi-sm-cad-axis-ortho">
          <line className="esi-sm-cad-axis-y" x1={frontAxis.x} y1={frontAxis.y} x2={frontAxis.x + axisLen} y2={frontAxis.y} />
          <line className="esi-sm-cad-axis-z" x1={frontAxis.x} y1={frontAxis.y} x2={frontAxis.x} y2={frontAxis.y - axisLen} />
          <circle cx={frontAxis.x} cy={frontAxis.y} r={1.8} />
          <text className="esi-sm-cad-axis-y" x={frontAxis.x + axisLen + 6} y={frontAxis.y + 2}>Y</text>
          <text className="esi-sm-cad-axis-z" x={frontAxis.x - 8} y={frontAxis.y - axisLen - 6}>Z</text>
          <text x={frontAxis.x + 10} y={frontAxis.y - axisLen - 20}>YZ</text>
        </g>
      </g>
      <g className="esi-sm-cad-quad-persp" clipPath={`url(#${perspClipId})`}>
        <g className="esi-sm-cad-plane-grid">
          {/* X direction lines */}
          {Array.from({ length: perspRows + 1 }, (_, iy) =>
            Array.from({ length: perspZLevels + 1 }, (_, iz) => {
              const a = perspP3(0, iy, iz);
              const b = perspP3(perspCols, iy, iz);
              return (
                <line
                  key={`p3-x-${iy}-${iz}`}
                  className={`esi-sm-cad-grid-line ${(iy + iz) % 2 === 0 ? "esi-sm-cad-grid-line--major" : ""}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                />
              );
            }),
          )}
          {/* Y direction lines */}
          {Array.from({ length: perspCols + 1 }, (_, ix) =>
            Array.from({ length: perspZLevels + 1 }, (_, iz) => {
              const a = perspP3(ix, 0, iz);
              const b = perspP3(ix, perspRows, iz);
              return (
                <line
                  key={`p3-y-${ix}-${iz}`}
                  className={`esi-sm-cad-grid-line ${(ix + iz) % 2 === 0 ? "esi-sm-cad-grid-line--major" : ""}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                />
              );
            }),
          )}
          {/* Z direction lines */}
          {Array.from({ length: perspCols + 1 }, (_, ix) =>
            Array.from({ length: perspRows + 1 }, (_, iy) => {
              const a = perspP3(ix, iy, 0);
              const b = perspP3(ix, iy, perspZLevels);
              return (
                <line
                  key={`p3-z-${ix}-${iy}`}
                  className={`esi-sm-cad-grid-line ${(ix + iy) % 3 === 0 ? "esi-sm-cad-grid-line--major" : ""}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                />
              );
            }),
          )}
        </g>
        <g className="esi-sm-cad-axis-ortho">
          <line className="esi-sm-cad-axis-x" x1={perspAxis.x} y1={perspAxis.y} x2={perspAxisXTip.x} y2={perspAxisXTip.y} />
          <line className="esi-sm-cad-axis-y" x1={perspAxis.x} y1={perspAxis.y} x2={perspAxisYTip.x} y2={perspAxisYTip.y} />
          <line className="esi-sm-cad-axis-z" x1={perspAxis.x} y1={perspAxis.y} x2={perspAxisZTip.x} y2={perspAxisZTip.y} />
          <circle cx={perspAxis.x} cy={perspAxis.y} r={1.8} />
          <text className="esi-sm-cad-axis-x" x={perspAxisXTip.x + 6} y={perspAxisXTip.y + 2}>X</text>
          <text className="esi-sm-cad-axis-y" x={perspAxisYTip.x + 6} y={perspAxisYTip.y - 2}>Y</text>
          <text className="esi-sm-cad-axis-z" x={perspAxisZTip.x - 8} y={perspAxisZTip.y - 6}>Z</text>
          <text x={perspAxis.x + 10} y={perspAxisZTip.y - 20}>XYZ</text>
        </g>
        <CarPerspectiveWire showGrid={false} showAxes={false} carAffine={perspCarAffine} />
      </g>
      <text className="esi-sm-cad-quad-label" x={168} y={98}>TOP</text>
      <text className="esi-sm-cad-quad-label" x={CAD_VIEW_SPLIT_X + CAD_STAGE_GSTEP} y={98}>FRONT</text>
      <text className="esi-sm-cad-quad-label" x={168} y={CAD_VIEW_SPLIT_Y + 16}>LEFT</text>
      <text className="esi-sm-cad-quad-label" x={CAD_VIEW_SPLIT_X + CAD_STAGE_GSTEP} y={CAD_VIEW_SPLIT_Y + 16}>PERSPECTIVE</text>
    </g>
  );
}

function CadPerspectiveFocus() {
  const clipId = useId().replace(/:/g, "");
  const axisPad = CAD_COORD_AXIS_PAD;
  const orthoStep = CAD_COORD_GRID_STEP;
  const axisLen = CAD_COORD_TRIAD_TICK;
  const stageW = 1072 - CAD_STAGE_GX;
  const stageH = CAD_STAGE_BOT - CAD_STAGE_TOP;
  const perspAxis = { x: CAD_STAGE_GX + axisPad, y: CAD_STAGE_BOT - axisPad };
  const perspAxisXTip = { x: perspAxis.x + axisLen, y: perspAxis.y };
  const perspAxisYTip = {
    x: perspAxis.x + axisLen * CAD_PERSP_AXIS_Y_SCREEN.ux,
    y: perspAxis.y + axisLen * CAD_PERSP_AXIS_Y_SCREEN.uy,
  };
  const perspAxisZTip = { x: perspAxis.x, y: perspAxis.y - axisLen };
  const perspVecX = {
    x: (perspAxisXTip.x - perspAxis.x) * (orthoStep / axisLen),
    y: (perspAxisXTip.y - perspAxis.y) * (orthoStep / axisLen),
  };
  const perspVecY = {
    x: (perspAxisYTip.x - perspAxis.x) * (orthoStep / axisLen),
    y: (perspAxisYTip.y - perspAxis.y) * (orthoStep / axisLen),
  };
  const perspVecZ = {
    x: (perspAxisZTip.x - perspAxis.x) * (orthoStep / axisLen),
    y: (perspAxisZTip.y - perspAxis.y) * (orthoStep / axisLen),
  };
  const perspP3 = (ix: number, iy: number, iz: number) => ({
    x: perspAxis.x + perspVecX.x * ix + perspVecY.x * iy + perspVecZ.x * iz,
    y: perspAxis.y + perspVecX.y * ix + perspVecY.y * iy + perspVecZ.y * iz,
  });
  const carAnchor = perspP3(2, 2, 0);
  const carScale = 0.92;
  const carM = perspSideProfileMatrix(
    carAnchor,
    CAR_REAR_WHEEL.x,
    CAR_REAR_WHEEL.y,
    carScale,
    orthoStep,
    perspVecX,
    perspVecZ,
  );
  const carAffine = {
    ...carM,
    extrudeX: PERSP_CAR_EXTRUDE_GRID_STEPS * perspVecY.x,
    extrudeY: PERSP_CAR_EXTRUDE_GRID_STEPS * perspVecY.y,
  };

  return (
    <g className="esi-sm-cad-persp-focus">
      <defs>
        <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
          <rect x={CAD_STAGE_GX + 0.75} y={CAD_STAGE_TOP} width={stageW - 1.5} height={stageH} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <g className="esi-sm-cad-axis-ortho">
          <line className="esi-sm-cad-axis-x" x1={perspAxis.x} y1={perspAxis.y} x2={perspAxisXTip.x} y2={perspAxisXTip.y} />
          <line className="esi-sm-cad-axis-y" x1={perspAxis.x} y1={perspAxis.y} x2={perspAxisYTip.x} y2={perspAxisYTip.y} />
          <line className="esi-sm-cad-axis-z" x1={perspAxis.x} y1={perspAxis.y} x2={perspAxisZTip.x} y2={perspAxisZTip.y} />
          <circle cx={perspAxis.x} cy={perspAxis.y} r={1.8} />
          <text className="esi-sm-cad-axis-x" x={perspAxisXTip.x + 8} y={perspAxisXTip.y + 2}>X</text>
          <text className="esi-sm-cad-axis-y" x={perspAxisYTip.x + 8} y={perspAxisYTip.y - 2}>Y</text>
          <text className="esi-sm-cad-axis-z" x={perspAxisZTip.x - 8} y={perspAxisZTip.y - 8}>Z</text>
        </g>
        <CarPerspectiveWire showGrid={false} showAxes={false} carAffine={carAffine} doorWork />
      </g>
    </g>
  );
}

/** Phase 6 — click CAD again, ESI→program, restore exact saved frame. */
function CadResumeScene() {
  return (
    <>
      <g className="esi-sm-cad-resume-launch" aria-hidden>
        <rect className="esi-sm-cad-tile" x="482" y="448" width="236" height="78" rx="16" fill="rgba(12,14,18,0.99)" stroke="rgba(255,255,255,0.24)" />
        <rect x="484" y="450" width="232" height="20" rx="10" fill="rgba(255,255,255,0.06)" />
        <path d="M 512 498 L 512 478 L 524 470 L 536 478 L 536 498 L 524 506 Z" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.25" />
        <line x1="524" y1="470" x2="524" y2="506" stroke="rgba(255,255,255,0.8)" strokeWidth="1.05" />
        <line x1="512" y1="478" x2="524" y2="486" stroke="rgba(255,255,255,0.72)" strokeWidth="1.05" />
        <line x1="536" y1="478" x2="524" y2="486" stroke="rgba(255,255,255,0.72)" strokeWidth="1.05" />
        <text className="esi-sm-cad-label" x="558" y="493" textAnchor="start" fontSize="11" letterSpacing="3" fill="rgba(255,255,255,0.78)">
          CAD SOFTWARE
        </text>
      </g>
      <g className="esi-sm-cad-resume-pointer" aria-hidden>
        <circle className="esi-sm-open-pointer-glow" cx="8" cy="8" r="18" fill="rgba(190,214,255,0.08)" />
        <circle className="esi-sm-open-pointer-core" cx="8" cy="8" r="8" />
      </g>
      <g className="esi-sm-cad-resume-grid-open" aria-hidden>
        <circle className="esi-sm-grid-bam" cx="600" cy="488" r="10" fill="none" stroke="rgba(255,255,255,0.78)" strokeWidth="1.4" />
        <g className="esi-sm-cad-open-shell">
          <rect
            className="esi-sm-cad-open-shell-frame"
            x="128"
            y="78"
            width="944"
            height="444"
            rx="20"
            fill="rgba(8,10,14,0.18)"
            stroke="rgba(255,255,255,0.22)"
          />
          <CadStageGrid />
        </g>
      </g>
      <g className="esi-sm-cad-resume-sync" aria-hidden>
        <path
          className="esi-sm-cad-resume-path"
          pathLength={1}
          d={CAD_RESUME_ESI_TO_CAD_D}
          fill="none"
          stroke="rgba(255,255,255,0.46)"
          strokeWidth={1.35}
          strokeDasharray="3 7"
        />
        <circle className="esi-sm-cad-resume-esi-node" cx={318} cy={520} r={4.5} />
        <circle className="esi-sm-cad-resume-esi-ping" cx={318} cy={520} r={7} />
        <circle className="esi-sm-cad-resume-pulse" r={2.8} />
        <circle className="esi-sm-cad-resume-cad-node" cx={600} cy={488} r={4.5} />
        <text
          className="esi-sm-cad-resume-label esi-sm-cad-resume-label--esi"
          x={332}
          y={514}
          textAnchor="start"
          fontSize={9}
          letterSpacing={2}
          fill="rgba(255,255,255,0.62)"
        >
          ESI · LAST SAVED
        </text>
        <text
          className="esi-sm-cad-resume-label esi-sm-cad-resume-label--cad"
          x={608}
          y={482}
          textAnchor="start"
          fontSize={9}
          letterSpacing={2}
          fill="rgba(255,255,255,0.62)"
        >
          NATIVE CAD
        </text>
        <text
          className="esi-sm-cad-resume-kicker"
          x={600}
          y={548}
          textAnchor="middle"
          fontSize={9.5}
          letterSpacing={3}
          fill="rgba(230,230,232,0.72)"
        >
          ESI → PROGRAM · RESTORING LAST SAVE
        </text>
      </g>
      <g className="esi-sm-cad-resume-model">
        <CadPerspectiveFocus />
        <g className="esi-sm-cad-resume-leftoff" aria-hidden>
          <rect x={472} y={44} width={256} height={28} rx={14} fill="rgba(10,12,18,0.9)" stroke="rgba(255,255,255,0.28)" />
          <text x={600} y={62} textAnchor="middle" fontSize={9} letterSpacing={2.4} fill="rgba(255,255,255,0.88)">
            LEFT OFF HERE · DRIVER DOOR (MID-FEATURE)
          </text>
        </g>
        <g className="esi-sm-cad-resume-hold" aria-hidden>
          <text x={600} y={548} textAnchor="middle" fontSize={9.5} letterSpacing={3} fill="rgba(230,230,232,0.72)">
            CAD READY · SAME SESSION · KEEP BUILDING
          </text>
        </g>
      </g>
      <g className="esi-sm-cad-resume-session" aria-hidden>
        <text
          className="esi-sm-cad-resume-version"
          x={600}
          y={128}
          textAnchor="middle"
          fontSize={8.5}
          letterSpacing={2.2}
          fill="rgba(255,255,255,0.5)"
        >
          v12 · SAME VERSION · UNCHANGED TIMELINE
        </text>
      </g>
    </>
  );
}

/** Two parallel lanes — branch keeps both threads. */
function CollabBranchLanes() {
  const lanes = [
    { y: 0, label: "YOU", sub: "your door" },
    { y: 88, label: "ALEX", sub: "roof graphic" },
  ];
  return (
    <g transform="translate(148, 248)" className="esi-sm-collab-branch-lanes">
      {lanes.map(({ y, label, sub }) => (
        <g key={label} transform={`translate(0, ${y})`}>
          <line
            x1={0}
            y1={0}
            x2={340}
            y2={0}
            stroke="rgba(255,255,255,0.24)"
            strokeWidth={1.25}
            strokeDasharray="5 7"
            strokeLinecap="round"
          />
          <circle cx={14} cy={0} r={9} fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.5)" strokeWidth={1.2} />
          <text x={34} y={5} fontSize={11} fontWeight={600} letterSpacing={2.2} fill="rgba(255,255,255,0.92)">
            {label}
          </text>
          <text x={34} y={22} fontSize={9} letterSpacing={1.2} fill="rgba(200,210,230,0.62)">
            {sub}
          </text>
        </g>
      ))}
    </g>
  );
}

/** Phase 7 — collab ping → Alex toast → branch/merge fork. */
function CadCollabGateScene() {
  return (
    <>
      <g className="esi-sm-collab-hub" aria-hidden>
        <circle className="esi-sm-collab-node esi-sm-collab-node--you" cx={468} cy={278} r={20} />
        <text className="esi-sm-collab-node-label" x={468} y={282} textAnchor="middle" fontSize={8} letterSpacing={1.6} fill="rgba(255,255,255,0.75)">
          YOU
        </text>
        <circle className="esi-sm-collab-node esi-sm-collab-node--esi" cx={600} cy={258} r={17} />
        <text className="esi-sm-collab-node-label esi-sm-collab-node-label--esi" x={600} y={262} textAnchor="middle" fontSize={7.5} letterSpacing={1.8} fill="rgba(200,220,255,0.9)">
          ESI
        </text>
        <circle className="esi-sm-collab-node esi-sm-collab-node--peer" cx={732} cy={278} r={20} />
        <text className="esi-sm-collab-node-label" x={732} y={282} textAnchor="middle" fontSize={8} letterSpacing={1.6} fill="rgba(255,255,255,0.75)">
          ALEX
        </text>
        <path
          className="esi-sm-collab-link esi-sm-collab-link--pulse"
          pathLength={1}
          d="M 488 278 L 600 258 L 712 278"
          fill="none"
          stroke="rgba(176,214,255,0.72)"
          strokeWidth={1.35}
          strokeDasharray="4 6"
        />
        <g className="esi-sm-collab-icon-mark">
          <rect x={512} y={168} width={176} height={36} rx={18} fill="rgba(16,22,32,0.94)" stroke="rgba(176,214,255,0.42)" strokeWidth={1} />
          <circle cx={536} cy={186} r={6} fill="rgba(168,236,200,0.9)" />
          <text x={552} y={190} textAnchor="start" fontSize={8} letterSpacing={2.6} fill="rgba(176,214,255,0.9)">
            SAME PROJECT
          </text>
        </g>
      </g>
      <g className="esi-sm-collab-message" aria-hidden>
        <rect x={340} y={96} width={520} height={80} rx={14} fill="rgba(14,18,28,0.97)" stroke="rgba(180,220,255,0.38)" strokeWidth={1.1} />
        <circle cx={378} cy={136} r={20} fill="rgba(32,38,52,0.98)" stroke="rgba(176,214,255,0.55)" strokeWidth={1} />
        <text x={378} y={140} textAnchor="middle" fontSize={10} fontWeight={600} letterSpacing={1.2} fill="rgba(220,236,255,0.95)">
          A
        </text>
        <text x={414} y={126} textAnchor="start" fontSize={12} fontWeight={600} letterSpacing={0.4} fill="rgba(252,252,254,0.96)">
          Alex updated the design
        </text>
        <text x={414} y={148} textAnchor="start" fontSize={10} letterSpacing={1.2} fill="rgba(200,210,230,0.7)">
          New roof graphic · you still have your door
        </text>
        <circle className="esi-sm-collab-message-dot" cx={832} cy={120} r={5} fill="rgba(255,140,110,0.92)" />
      </g>
      <g className="esi-sm-collab-merge-ui" aria-hidden>
        <rect x={88} y={108} width={480} height={372} rx={16} fill="rgba(255,255,255,0.035)" stroke="rgba(255,255,255,0.34)" strokeWidth={1.2} strokeDasharray="7 5" />
        <text x={328} y={152} textAnchor="middle" fontSize={13} letterSpacing={4.2} fill="rgba(255,255,255,0.92)">
          KEEP BOTH
        </text>
        <text x={328} y={178} textAnchor="middle" fontSize={9} letterSpacing={2.2} fill="rgba(200,210,230,0.62)">
          TWO COPIES
        </text>
        <CollabBranchLanes />
        <Car3D x={118} y={228} scale={0.44} />

        <rect x={632} y={108} width={480} height={372} rx={16} fill="rgba(255,255,255,0.05)" stroke="rgba(168,236,200,0.42)" strokeWidth={1.4} />
        <text x={872} y={152} textAnchor="middle" fontSize={13} letterSpacing={4.2} fill="rgba(255,255,255,0.96)">
          COMBINE
        </text>
        <text x={872} y={178} textAnchor="middle" fontSize={9} letterSpacing={2.2} fill="rgba(200,210,230,0.62)">
          ONE SAVE
        </text>
        <g className="esi-sm-collab-merge-in">
          <Car3D x={648} y={248} scale={0.36} wire />
          <path
            d="M 780 290 L 820 268 L 860 290"
            fill="none"
            stroke="rgba(168,236,200,0.55)"
            strokeWidth={1.2}
            strokeLinecap="round"
          />
          <Car3D x={868} y={228} scale={0.62} yaw={0.48} />
        </g>
        <g className="esi-sm-collab-merge-ghost" aria-hidden>
          <Car3D x={700} y={252} scale={0.34} wire yaw={0.52} />
        </g>
      </g>
    </>
  );
}

/** Phase 8 — shows only the path the visitor chose (branch vs merge). */
function CadMergeOutcomeScene() {
  return (
    <>
      <g className="esi-sm-outcome-branch" aria-hidden>
        <rect x={48} y={88} width={1104} height={424} rx={18} fill="rgba(8,10,16,0.45)" stroke="rgba(255,255,255,0.22)" strokeWidth={1} />
        <line x1={600} y1={108} x2={600} y2={492} stroke="rgba(255,255,255,0.28)" strokeWidth={1.5} strokeDasharray="4 6" />
        <text x={300} y={132} textAnchor="middle" fontSize={12} letterSpacing={4} fill="rgba(255,255,255,0.9)">
          YOUR COPY
        </text>
        <text x={900} y={132} textAnchor="middle" fontSize={12} letterSpacing={4} fill="rgba(180,220,255,0.92)">
          ALEX&apos;S COPY
        </text>
        <Car3D x={72} y={198} scale={0.54} yaw={0.4} />
        <Car3D x={652} y={198} scale={0.54} wire yaw={0.5} />
        <text x={600} y={518} textAnchor="middle" fontSize={10} letterSpacing={2.8} fill="rgba(200,210,230,0.58)">
          TWO COPIES · COMBINE LATER IF YOU WANT
        </text>
      </g>
      <g className="esi-sm-outcome-merge" aria-hidden>
        <rect x={168} y={100} width={864} height={400} rx={20} fill="rgba(255,255,255,0.04)" stroke="rgba(168,236,200,0.38)" strokeWidth={1.5} />
        <Car3D x={108} y={188} scale={0.38} wire yaw={0.38} />
        <Car3D x={468} y={188} scale={0.38} wire yaw={0.52} />
        <path
          d="M 380 268 L 420 248 L 460 268"
          fill="none"
          stroke="rgba(168,236,200,0.45)"
          strokeWidth={1.1}
          strokeLinecap="round"
        />
        <Car3D x={248} y={158} scale={0.86} yaw={0.46} />
        <g className="esi-sm-outcome-stamp" transform="translate(928, 360)">
          <rect x={-36} y={-36} width={72} height={72} rx={10} fill="none" stroke="rgba(255,255,255,0.82)" strokeWidth={1.8} strokeDasharray="3 4" />
          <polyline points="-14,2 -2,18 18,-10" fill="none" stroke="rgba(255,255,255,0.96)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <text x={600} y={528} textAnchor="middle" fontSize={11} letterSpacing={3.2} fill="rgba(168,236,200,0.82)">
          COMBINED · ONE SAVE · BOTH CHANGES
        </text>
      </g>
    </>
  );
}

/** Phase 11 — fork UI: two paths, no copy stacked on the car. */
function CadPmGateScene() {
  return (
    <>
      <g className="esi-sm-pm-gate-stage" aria-hidden>
        <rect
          x={148}
          y={88}
          width={904}
          height={424}
          rx={22}
          fill="rgba(8,10,16,0.35)"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={1}
        />
        <g className="esi-sm-pm-gate-ship">
          <Car3D x={248} y={168} scale={0.78} yaw={0.44} />
        </g>
        <g className="esi-sm-pm-gate-anchor">
          <Car3D x={700} y={188} scale={0.52} yaw={0.48} />
        </g>
      </g>
      <g className="esi-sm-pm-gate-path esi-sm-pm-gate-path--restart" aria-hidden>
        <rect x={128} y={368} width={360} height={148} rx={16} fill="rgba(255,255,255,0.04)" stroke="rgba(200,220,255,0.42)" strokeWidth={1.1} />
        <text x={308} y={408} textAnchor="middle" fontSize={10} letterSpacing={3.2} fill="rgba(200,220,255,0.82)">
          RESTART
        </text>
        <text x={308} y={438} textAnchor="middle" fontSize={22} fontWeight={600} letterSpacing={1} fill="rgba(252,252,254,0.96)">
          v06
        </text>
        <text x={308} y={468} textAnchor="middle" fontSize={9.5} letterSpacing={1.2} fill="rgba(200,210,230,0.62)">
          Anchor the timeline at the stable line
        </text>
      </g>
      <g className="esi-sm-pm-gate-path esi-sm-pm-gate-path--stay" aria-hidden>
        <rect x={712} y={368} width={360} height={148} rx={16} fill="rgba(255,255,255,0.05)" stroke="rgba(168,236,200,0.45)" strokeWidth={1.1} />
        <text x={892} y={408} textAnchor="middle" fontSize={10} letterSpacing={3.2} fill="rgba(168,236,200,0.88)">
          STAY
        </text>
        <text x={892} y={438} textAnchor="middle" fontSize={22} fontWeight={600} letterSpacing={1} fill="rgba(252,252,254,0.96)">
          v12
        </text>
        <text x={892} y={468} textAnchor="middle" fontSize={9.5} letterSpacing={1.2} fill="rgba(200,210,230,0.62)">
          Keep the ship line · branch when ready
        </text>
      </g>
    </>
  );
}

function SceneFrame({
  i,
  gate,
  children,
}: {
  i: number;
  gate?: "merge" | "pm";
  children: React.ReactNode;
}) {
  const gateClass =
    gate === "merge" ? " esi-landing__sm-scene--gate-merge" : gate === "pm" ? " esi-landing__sm-scene--gate-pm" : "";
  return (
    <div
      className={`esi-landing__sm-scene esi-landing__sm-scene--p${i}${gateClass}`}
      style={gate ? undefined : ({ opacity: `var(--esi-sm-p${i})` } as CSSProperties)}
      aria-hidden
    >
      {children}
    </div>
  );
}

export function LandingScrollMachineRebuilt() {
  const ref = useRef<HTMLElement>(null);
  const [mergeChoice, setMergeChoice] = useState<MergeChoice | null>(null);
  const [pmChoice, setPmChoice] = useState<PmChoice | null>(null);
  const [cadOpen, setCadOpen] = useState(false);

  const mergeChoiceRef = useRef<MergeChoice | null>(null);
  const pmChoiceRef = useRef<PmChoice | null>(null);
  const cadOpenRef = useRef(false);
  const mergeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    mergeChoiceRef.current = mergeChoice;
  }, [mergeChoice]);
  useEffect(() => {
    pmChoiceRef.current = pmChoice;
  }, [pmChoice]);
  useEffect(() => {
    cadOpenRef.current = cadOpen;
  }, [cadOpen]);

  /** Restore scroll position can skip phase 1 before paint — mount CAD scenes so later beats still render. */
  useLayoutEffect(() => {
    const section = ref.current;
    if (!section) return;
    const total = Math.max(1, section.offsetHeight - window.innerHeight);
    const rawP = clamp01(-section.getBoundingClientRect().top / total);
    let storyP = rawP;
    if (!mergeChoiceRef.current && rawP >= MERGE_RAW_GATE) storyP = MERGE_STORY_HOLD;
    else if (mergeChoiceRef.current && !pmChoiceRef.current && rawP >= PM_RAW_GATE) storyP = PM_STORY_HOLD;
    const q1 = phaseLocal(storyP, PHASES[1].start, PHASES[1].end);
    /* Restore scroll past CONNECT — phases 2+ must mount even if q1 hook missed one frame. */
    if (!cadOpenRef.current && (q1 > 0.76 || rawP >= PHASES[2].start)) {
      cadOpenRef.current = true;
      setCadOpen(true);
    }
  }, []);

  const onMergePick = useCallback((choice: MergeChoice) => {
    if (mergeTimerRef.current) {
      clearTimeout(mergeTimerRef.current);
      mergeTimerRef.current = null;
    }
    setMergeChoice(choice);
    mergeChoiceRef.current = choice;
  }, []);

  const onPmPick = useCallback((choice: PmChoice) => {
    if (pmTimerRef.current) {
      clearTimeout(pmTimerRef.current);
      pmTimerRef.current = null;
    }
    setPmChoice(choice);
    pmChoiceRef.current = choice;
  }, []);

  useEffect(() => {
    const section = ref.current;
    if (!section) return;

    let rafId = 0;
    const update = () => {
      const rect = section.getBoundingClientRect();
      const total = Math.max(1, section.offsetHeight - window.innerHeight);
      const rawP = clamp01(-rect.top / total);

      let storyP = rawP;
      if (!mergeChoiceRef.current && rawP >= MERGE_RAW_GATE) storyP = MERGE_STORY_HOLD;
      else if (mergeChoiceRef.current && !pmChoiceRef.current && rawP >= PM_RAW_GATE) storyP = PM_STORY_HOLD;

      const waitMerge = !mergeChoiceRef.current && rawP >= MERGE_RAW_GATE;
      const waitPm = !!mergeChoiceRef.current && !pmChoiceRef.current && rawP >= PM_RAW_GATE;

      if (waitMerge && !mergeTimerRef.current) {
        mergeTimerRef.current = setTimeout(() => onMergePick("merge"), AUTO_PICK_DELAY_MS);
      } else if (!waitMerge && mergeTimerRef.current) {
        clearTimeout(mergeTimerRef.current);
        mergeTimerRef.current = null;
      }

      if (waitPm && !pmTimerRef.current) {
        pmTimerRef.current = setTimeout(() => onPmPick("restart"), AUTO_PICK_DELAY_MS);
      } else if (!waitPm && pmTimerRef.current) {
        clearTimeout(pmTimerRef.current);
        pmTimerRef.current = null;
      }

      const q1 = phaseLocal(storyP, PHASES[1].start, PHASES[1].end);
      const shouldOpenCad = q1 > 0.76;
      if (cadOpenRef.current !== shouldOpenCad) {
        cadOpenRef.current = shouldOpenCad;
        setCadOpen(shouldOpenCad);
      }

      section.style.setProperty("--esi-sm-p", storyP.toFixed(4));
      section.style.setProperty("--esi-sm-p-raw", rawP.toFixed(4));
      section.style.setProperty("--esi-sm-wait", waitMerge ? "1" : "0");
      section.style.setProperty("--esi-sm-wait-pm", waitPm ? "1" : "0");
      section.style.setProperty("--esi-sm-vis-branch", mergeChoiceRef.current === "branch" ? "1" : "0");
      section.style.setProperty("--esi-sm-vis-merge", mergeChoiceRef.current === "merge" ? "1" : "0");
      section.style.setProperty("--esi-sm-choice-lock", mergeChoiceRef.current ? "1" : "0");
      section.style.setProperty("--esi-sm-vis-pm-restart", pmChoiceRef.current === "restart" ? "1" : "0");
      section.style.setProperty("--esi-sm-vis-pm-continue", pmChoiceRef.current === "continue" ? "1" : "0");
      section.style.setProperty("--esi-sm-pm-lock", pmChoiceRef.current ? "1" : "0");
      section.style.setProperty("--esi-sm-connect-cad", cadOpenRef.current ? "1" : "0");
      section.style.setProperty("--esi-sm-scale", "1");

      const q4 = phaseLocal(storyP, PHASES[4].start, PHASES[4].end);
      const q5 = phaseLocal(storyP, PHASES[5].start, PHASES[5].end);
      /** Short crossfade: 4-view sheet hands off to fullscreen 3D (no stacked viewports). */
      const sheetTo3dCross = smoothstep01(storyP, CAD_SHEET_TO_3D_CROSS_START, CAD_SHEET_TO_3D_CROSS_END);
      for (let i = 0; i < 14; i += 1) {
        const r = PHASES[i];
        const fade = i >= 10 && i <= 13 ? 0.018 : 0.042;
        let stagedOpacity = phaseOpacity(storyP, r.start, r.end, fade);
        if (i === 4) stagedOpacity *= 1 - sheetTo3dCross;
        if (i === 5) {
          const base5 = phaseOpacity(storyP, r.start, r.end);
          stagedOpacity = Math.max(base5, sheetTo3dCross * phaseOpacity(storyP, PHASES[4].start, PHASES[5].end));
        }
        section.style.setProperty(`--esi-sm-p${i}`, stagedOpacity.toFixed(3));
        section.style.setProperty(`--esi-sm-q${i}`, phaseLocal(storyP, r.start, r.end).toFixed(4));
        section.style.setProperty(`--esi-sm-t${i}`, "0");
      }
      const q2 = phaseLocal(storyP, PHASES[2].start, PHASES[2].end);
      const q4Smooth = q4 * q4 * (3 - 2 * q4);
      const hit = clamp01((q1 - 0.78) * 7) * (1 - clamp01((q1 - 0.9) * 8));
      // Ensure the phase-1 opening reaches full expansion before phase handoff.
      const openFlow = clamp01((q1 - 0.76) * 4.2);
      // Sequence: grid fully appears first, then CAD connects to ESI.
      const connectProgress = clamp01((q2 - 0.72) * 3.6);
      section.style.setProperty("--esi-sm-hit", hit.toFixed(3));
      section.style.setProperty("--esi-sm-openflow", openFlow.toFixed(3));
      section.style.setProperty("--esi-sm-connect-progress", connectProgress.toFixed(3));
      section.style.setProperty("--esi-sm-q4-eased", q4Smooth.toFixed(3));
      const q5Smooth = q5 * q5 * (3 - 2 * q5);
      section.style.setProperty("--esi-sm-q5-eased", q5Smooth.toFixed(3));
      const tail = cadSaveChoreography(storyP);
      const resume = cadResumeChoreography(storyP);
      section.style.setProperty("--esi-sm-resume-break", resume.breakA.toFixed(4));
      section.style.setProperty("--esi-sm-resume-launch", resume.launchA.toFixed(4));
      section.style.setProperty("--esi-sm-resume-openflow", resume.openFlow.toFixed(4));
      section.style.setProperty("--esi-sm-resume-hit", resume.hit.toFixed(4));
      section.style.setProperty("--esi-sm-resume-grid", resume.openFlow.toFixed(4));
      section.style.setProperty("--esi-sm-resume-sync", resume.syncA.toFixed(4));
      section.style.setProperty("--esi-sm-resume-model-a", resume.modelA.toFixed(4));
      section.style.setProperty("--esi-sm-resume-badge", resume.badgeA.toFixed(4));
      section.style.setProperty("--esi-sm-resume-hold", resume.holdA.toFixed(4));
      section.style.setProperty("--esi-sm-restore-ui", resume.syncA.toFixed(4));

      let zoom3d = 0;
      let body3d = 0;
      let doorPhase = 0;
      let doorWorkA = 0;
      let doorGlow = 0;

      if (storyP >= CAD_P6) {
        zoom3d = resume.zoom3d;
        body3d = resume.body3d;
        doorPhase = resume.doorPhase;
        doorWorkA = resume.doorPhase > 0 ? 1 : 0;
        doorGlow = resume.doorPhase > 0 ? clamp01(CAD_DOOR_SAVED_PHASE * 1.1) : 0;
      } else {
        zoom3d = easeOutCubic(smoothstep01(storyP, CAD_3D_ZOOM_START, CAD_3D_ZOOM_FULL));
        body3d = smoothstep01(storyP, CAD_3D_ZOOM_FULL - 0.01, CAD_3D_BODY_FULL);
        doorWorkA = cadP5Band(storyP, CAD_DOOR_BUILD_SCROLL_START, CAD_SAVE_MOMENT_START);
        const doorBuildDen = Math.max(1e-6, CAD_DOOR_BUILD_SCROLL_END - CAD_DOOR_BUILD_SCROLL_START);
        if (storyP >= CAD_DOOR_BUILD_SCROLL_START) {
          const t = clamp01((storyP - CAD_DOOR_BUILD_SCROLL_START) / doorBuildDen);
          doorPhase = easeOutCubic(t);
        }
        doorGlow = clamp01(doorPhase * doorWorkA * 1.15);
      }

      section.style.setProperty("--esi-sm-3d-zoom", zoom3d.toFixed(4));
      section.style.setProperty("--esi-sm-3d-body", body3d.toFixed(4));
      section.style.setProperty("--esi-sm-3d-ready", body3d.toFixed(4));
      section.style.setProperty("--esi-sm-door-work-on", doorWorkA.toFixed(4));
      section.style.setProperty("--esi-sm-door-phase", doorPhase.toFixed(4));
      section.style.setProperty("--esi-sm-door-glow", doorGlow.toFixed(4));
      section.style.setProperty(
        "--esi-sm-persp-geom-alpha",
        (storyP >= CAD_P6 ? 0 : tail.perspAlpha).toFixed(4),
      );
      const p5Status = cadP5StatusWeights(storyP);
      section.style.setProperty("--esi-sm-p5-beat", String(p5Status[0] > p5Status[1] && p5Status[0] > p5Status[2] ? 0 : p5Status[2] > 0.35 ? 2 : p5Status[3] > 0.35 ? 3 : 1));
      for (let b = 0; b < 4; b += 1) {
        section.style.setProperty(`--esi-sm-p5-s${b}`, p5Status[b].toFixed(4));
      }
      section.style.setProperty("--esi-sm-save-ring", tail.saveRing.toFixed(4));
      section.style.setProperty("--esi-sm-save-badge-pop", tail.saveBadgePop.toFixed(4));
      section.style.setProperty("--esi-sm-save-badge-a", tail.saveBadgeAlpha.toFixed(4));
      section.style.setProperty("--esi-sm-save-esi-a", tail.esiLineAlpha.toFixed(4));
      section.style.setProperty("--esi-sm-save-dim", tail.saveDim.toFixed(4));
      const collab = cadCollabChoreography(storyP);
      section.style.setProperty("--esi-sm-collab-icon-a", collab.collabIconA.toFixed(4));
      section.style.setProperty("--esi-sm-collab-pulse", collab.collabPulseA.toFixed(4));
      section.style.setProperty("--esi-sm-collab-message-a", collab.messageA.toFixed(4));
      section.style.setProperty("--esi-sm-collab-merge-ui", collab.mergeUiA.toFixed(4));
      /** LEFT profile fold settles before the 4-view sheet eases out. */
      const cadSideFoldEased = q5 > 0.04 ? 1 : q4Smooth;
      section.style.setProperty("--esi-sm-cad-side-fold", cadSideFoldEased.toFixed(3));
      section.style.setProperty("--esi-sm-sync-clarity", clamp01((connectProgress - 0.08) * 1.6).toFixed(3));
      section.style.setProperty("--esi-sm-rail-opacity", clamp01((q2 - 0.74) * 3.8).toFixed(3));
      // Hard gate: shapes start only after sync-to-ESI is essentially complete.
      section.style.setProperty("--esi-sm-car-enter", clamp01((connectProgress - 0.96) * 25).toFixed(3));
    };

    const onScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
      if (mergeTimerRef.current) clearTimeout(mergeTimerRef.current);
      if (pmTimerRef.current) clearTimeout(pmTimerRef.current);
    };
  }, [onMergePick, onPmPick]);

  return (
    <section
      ref={ref}
      className={`esi-landing__sm ${mergeChoice ? `esi-landing__sm--merge-${mergeChoice}` : ""} ${pmChoice ? `esi-landing__sm--pm-${pmChoice}` : ""}`}
      aria-label="Esi marketing animation timeline"
    >
      <div className="esi-landing__sm-sticky">
        <div className="esi-landing__sm-stage">
          <SceneFrame i={0}>
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
            </svg>
          </SceneFrame>
          <SceneFrame i={1}>
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
              <defs>
                <linearGradient id="esi-pointer-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="58%" stopColor="#edf1f8" />
                  <stop offset="100%" stopColor="#d8deea" />
                </linearGradient>
                <radialGradient id="esi-pointer-halo" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="rgba(190,214,255,0.08)" />
                  <stop offset="100%" stopColor="rgba(190,214,255,0.02)" />
                </radialGradient>
                <filter id="esi-pointer-shadow" x="-120%" y="-120%" width="320%" height="320%">
                  <feDropShadow dx="0" dy="1.3" stdDeviation="1.1" floodColor="#000000" floodOpacity="0.4" />
                  <feDropShadow dx="0" dy="5" stdDeviation="4.8" floodColor="#000000" floodOpacity="0.2" />
                </filter>
                <linearGradient id="esi-cad-tile-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(28,30,36,0.99)" />
                  <stop offset="100%" stopColor="rgba(12,14,18,0.99)" />
                </linearGradient>
                <linearGradient id="esi-cad-chip-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.16)" />
                  <stop offset="100%" stopColor="rgba(255,255,255,0.05)" />
                </linearGradient>
              </defs>
              <g className="esi-sm-cad-launch" opacity="0.96">
                <rect className="esi-sm-cad-tile" x="482" y="448" width="236" height="78" rx="16" fill="url(#esi-cad-tile-grad)" stroke="rgba(255,255,255,0.24)" />
                <rect x="484" y="450" width="232" height="20" rx="10" fill="rgba(255,255,255,0.06)" />
                <path d="M 512 498 L 512 478 L 524 470 L 536 478 L 536 498 L 524 506 Z" fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.25" />
                <line x1="524" y1="470" x2="524" y2="506" stroke="rgba(255,255,255,0.8)" strokeWidth="1.05" />
                <line x1="512" y1="478" x2="524" y2="486" stroke="rgba(255,255,255,0.72)" strokeWidth="1.05" />
                <line x1="536" y1="478" x2="524" y2="486" stroke="rgba(255,255,255,0.72)" strokeWidth="1.05" />
                <text className="esi-sm-cad-label" x="558" y="493" textAnchor="start" fontSize="11" letterSpacing="3" fill="rgba(255,255,255,0.78)">
                  CAD SOFTWARE
                </text>
              </g>
              <g className="esi-sm-open-pointer">
                <circle className="esi-sm-open-pointer-glow" cx="8" cy="8" r="18" fill="url(#esi-pointer-halo)" />
                <circle className="esi-sm-open-pointer-core" cx="8" cy="8" r="8" />
              </g>
              {cadOpen && (
                <g className="esi-sm-cad-grid-open" aria-hidden>
                  <circle className="esi-sm-grid-bam" cx="600" cy="488" r="10" fill="none" stroke="rgba(255,255,255,0.78)" strokeWidth="1.4" />
                  <g className="esi-sm-cad-open-shell">
                    <rect
                      className="esi-sm-cad-open-shell-frame"
                      x="128"
                      y="78"
                      width="944"
                      height="444"
                      rx="20"
                      fill="rgba(8,10,14,0.18)"
                      stroke="rgba(255,255,255,0.22)"
                    />
                    <CadStageGrid />
                  </g>
                </g>
              )}
            </svg>
          </SceneFrame>
          {cadOpen && (
            <>
              <SceneFrame i={2}>
                <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
              <g className="esi-sm-grid-pop" aria-hidden>
                <CadStageGrid />
              </g>
              <path
                className="esi-sm-cad-to-esi"
                d="M 600 488 C 540 508, 442 522, 318 520"
                fill="none"
                stroke="rgba(255,255,255,0.52)"
                strokeWidth="1.3"
                strokeDasharray="3 7"
              />
              <circle className="esi-sm-cad-to-esi-node" cx="318" cy="520" r="4.5" />
              <circle className="esi-sm-cad-to-esi-ping" cx="318" cy="520" r="7" />
              <circle className="esi-sm-cad-to-esi-pulse" r="2.8">
                <animateMotion
                  dur="1.45s"
                  repeatCount="indefinite"
                  path="M 600 488 C 540 508, 442 522, 318 520"
                />
              </circle>
              <text
                className="esi-sm-cad-to-esi-label"
                x="374"
                y="502"
                textAnchor="middle"
                fontSize="9.5"
                letterSpacing="2.1"
                fill="rgba(255,255,255,0.72)"
              >
                SYNCED TO ESI
              </text>
                </svg>
              </SceneFrame>
              <SceneFrame i={3}>
                <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
                  <CadStageGrid />
                  <g className="esi-sm-cad-sketch-guides">
                    <g transform="translate(220 195)">
                      <path className="esi-sm-draw esi-sm-draw--draft-body" pathLength={1} d={CAR_BODY_D} fill="none" stroke="rgba(255,255,255,0.34)" strokeWidth="1.2" />
                      <path className="esi-sm-draw esi-sm-draw--draft-base" pathLength={1} d={CAR_GLASS_D} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.05" />
                      <line className="esi-sm-draw esi-sm-draw--draft-base" pathLength={1} x1="102" y1="202" x2="748" y2="202" stroke="rgba(255,255,255,0.26)" strokeWidth="1" />
                      <path className="esi-sm-draw esi-sm-draw--draft-body" pathLength={1} d="M 150 202 Q 152 172 194 172 Q 236 172 238 202" fill="none" stroke="rgba(255,255,255,0.24)" strokeWidth="1" />
                      <path className="esi-sm-draw esi-sm-draw--draft-body" pathLength={1} d="M 578 202 Q 580 172 622 172 Q 664 172 666 202" fill="none" stroke="rgba(255,255,255,0.24)" strokeWidth="1" />
                      <ellipse className="esi-sm-pop esi-sm-pop--draft-wheel-a" cx={CAR_REAR_WHEEL.x} cy={CAR_REAR_WHEEL.y} rx="40" ry="16.8" fill="none" stroke="rgba(255,255,255,0.26)" strokeWidth="1.05" />
                      <ellipse className="esi-sm-pop esi-sm-pop--draft-wheel-b" cx={CAR_FRONT_WHEEL.x} cy={CAR_FRONT_WHEEL.y} rx="40" ry="16.8" fill="none" stroke="rgba(255,255,255,0.26)" strokeWidth="1.05" />
                    </g>
                  </g>
                  <g className="esi-sm-cad-sketch-car">
                    <Car3D wire />
                  </g>
                </svg>
              </SceneFrame>
              <SceneFrame i={4}>
                <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
                  <CadStageGrid />
                  <CadFourViewport />
                </svg>
              </SceneFrame>
              <SceneFrame i={5}>
                <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg esi-landing__sm-svg--persp-3d">
                  <g className="esi-sm-p5-stage">
                  <CadStageGrid className="esi-sm-cad-stage-grid--phase5" />
                  <CadPerspectiveFocus />
                  <g className="esi-sm-p5-status" aria-hidden>
                    <rect x={508} y={44} width={184} height={28} rx={14} fill="rgba(10,12,18,0.88)" stroke="rgba(255,255,255,0.16)" />
                    <text className="esi-sm-p5-status-t esi-sm-p5-status-t--0" x={600} y={62} textAnchor="middle" fontSize={9} letterSpacing={2.8} fill="rgba(255,255,255,0.55)">
                      LOADING 3D VIEW
                    </text>
                    <text className="esi-sm-p5-status-t esi-sm-p5-status-t--1" x={600} y={62} textAnchor="middle" fontSize={9} letterSpacing={2.8} fill="rgba(255,255,255,0.72)">
                      3D READY · FULL MODEL
                    </text>
                    <text className="esi-sm-p5-status-t esi-sm-p5-status-t--2" x={600} y={62} textAnchor="middle" fontSize={9} letterSpacing={2.6} fill="rgba(255,255,255,0.82)">
                      ADDING FEATURE · DRIVER DOOR
                    </text>
                    <text className="esi-sm-p5-status-t esi-sm-p5-status-t--3" x={600} y={62} textAnchor="middle" fontSize={9} letterSpacing={2.4} fill="rgba(255,255,255,0.92)">
                      SAVED · v08 ON ESI
                    </text>
                  </g>
                  </g>
                  <rect className="esi-sm-cad-save-dim" x={128} y={78} width={944} height={444} fill="rgba(0,0,0,0.55)" stroke="none" aria-hidden />
                  <g className="esi-sm-cad-save-moment" aria-hidden>
                    {[0, 1, 2, 3].map((i) => (
                      <circle
                        key={i}
                        className={`esi-sm-cad-save-ring esi-sm-cad-save-ring--${i}`}
                        cx={600}
                        cy={300}
                        r={48 + i * 38}
                        fill="none"
                        stroke="rgba(255,255,255,0.55)"
                        strokeWidth={1.2 - i * 0.15}
                      />
                    ))}
                    <g className="esi-sm-cad-save-badge">
                      <rect x={388} y={228} width={424} height={144} rx={12} fill="rgba(14,16,22,0.96)" stroke="rgba(255,255,255,0.22)" strokeWidth={1.1} />
                      <circle cx={424} cy={264} r={8} fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.55)" strokeWidth={1} />
                      <text x={442} y={268} fontSize={10} letterSpacing={2.2} fill="rgba(255,255,255,0.78)">
                        ESI TIMELINE
                      </text>
                      <text className="esi-sm-cad-save-badge__title" x={600} y={298} textAnchor="middle" fontSize={16} fontWeight={700} letterSpacing={3} fill="rgba(252,252,254,0.96)">
                        SNAPSHOT CAPTURED
                      </text>
                      <text x={600} y={324} textAnchor="middle" fontSize={10} letterSpacing={1.6} fill="rgba(230,230,232,0.62)">
                        v08 · driver door · mid-feature
                      </text>
                      <line x1={412} y1={342} x2={788} y2={342} stroke="rgba(255,255,255,0.1)" strokeWidth={0.8} />
                      <text className="esi-sm-cad-save-esi-line" x={600} y={362} textAnchor="middle" fontSize={9.5} fontWeight={600} letterSpacing={2} fill="rgba(255,255,255,0.78)">
                        Every save stacks on one clock — reopen anytime
                      </text>
                    </g>
                  </g>
                </svg>
              </SceneFrame>
              <SceneFrame i={6}>
                <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg esi-landing__sm-svg--resume">
                  <CadResumeScene />
                </svg>
              </SceneFrame>
              <SceneFrame i={7} gate="merge">
                <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg esi-landing__sm-svg--collab">
                  <CadCollabGateScene />
                </svg>
              </SceneFrame>
              <SceneFrame i={8}>
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg esi-landing__sm-svg--outcome">
              <CadMergeOutcomeScene />
            </svg>
              </SceneFrame>
              <SceneFrame i={9}>
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
              <Car3D x={170} y={184} scale={0.9} yaw={0.47} />
              <text x="600" y="528" textAnchor="middle" fontSize="13" letterSpacing="5" fill="rgba(255,255,255,0.66)">
                v12 · SHIP
              </text>
            </svg>
              </SceneFrame>
              <SceneFrame i={10}>
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg esi-landing__sm-svg--client">
              <g className="esi-sm-rewind-ghost" aria-hidden>
                <Car3D x={220} y={196} scale={0.82} yaw={0.42} />
              </g>
              <g className="esi-sm-rewind-core" aria-hidden>
                <Car3D x={248} y={178} scale={0.86} yaw={0.46} />
              </g>
              <g className="esi-sm-client-toast" aria-hidden>
                <rect x={382} y={72} width={436} height={88} rx={14} fill="rgba(14,18,28,0.96)" stroke="rgba(255,255,255,0.22)" strokeWidth={1} />
                <circle cx={418} cy={116} r={18} fill="rgba(48,38,32,0.98)" stroke="rgba(255,180,140,0.55)" strokeWidth={1} />
                <text x={418} y={120} textAnchor="middle" fontSize={9} fontWeight={600} letterSpacing={1} fill="rgba(255,220,200,0.95)">
                  C
                </text>
                <text x={452} y={106} textAnchor="start" fontSize={11} fontWeight={600} letterSpacing={0.5} fill="rgba(252,252,254,0.96)">
                  Client prefers an earlier direction
                </text>
                <text x={452} y={128} textAnchor="start" fontSize={9.5} letterSpacing={1.3} fill="rgba(200,210,230,0.68)">
                  v06 reads better than the v12 you just shipped
                </text>
              </g>
            </svg>
              </SceneFrame>
              <SceneFrame i={11} gate="pm">
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg esi-landing__sm-svg--pm-gate">
              <CadPmGateScene />
            </svg>
              </SceneFrame>
              <SceneFrame i={12}>
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
              {pmChoice === "continue" ? <Car3D x={170} y={184} scale={0.9} yaw={0.47} /> : <Car3D x={220} y={196} scale={0.86} yaw={0.36} />}
            </svg>
              </SceneFrame>
              <SceneFrame i={13}>
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg esi-landing__sm-svg--hero">
              <g className="esi-sm-hero-panel" aria-hidden>
                <rect x="110" y="52" width="980" height="496" rx="24" fill="rgba(10,12,18,0.76)" stroke="rgba(255,255,255,0.18)" />
              </g>
              <g className="esi-sm-hero-car" aria-hidden>
                <Car3D x={200} y={148} scale={0.88} yaw={0.48} />
              </g>
              <text className="esi-sm-hero-tag" x="600" y="532" textAnchor="middle" fontSize="12" letterSpacing="4">
                ONE TIMELINE · EVERY VERSION ACCOUNTED FOR
              </text>
            </svg>
              </SceneFrame>
            </>
          )}
        </div>

        {PANELS.map((panel) => (
          <article
            key={panel.tag}
            data-phase={panel.phase}
            className={`esi-landing__sm-panel esi-landing__sm-panel--${panel.pos}`}
            style={{ opacity: panelOpacityVar(panel.phase) } as CSSProperties}
          >
            <p className="esi-landing__sm-panel-tag">{panel.tag}</p>
            <p className="esi-landing__sm-panel-body">
              <strong>{panel.title}</strong>
              {panel.text ? <> {panel.text}</> : null}
            </p>
          </article>
        ))}

        <div className="esi-landing__sm-choice-dock esi-landing__sm-choice-dock--merge" style={{ pointerEvents: mergeChoice ? "none" : "auto" } as CSSProperties}>
          {!mergeChoice && (
            <>
              <div className="esi-landing__sm-merge-countdown" aria-hidden>
                <span className="esi-landing__sm-merge-countdown-fill" />
              </div>
              <p className="esi-landing__sm-choice-hint esi-landing__sm-choice-hint--merge">
                Alex updated the file — <strong>keep both copies</strong> or <strong>combine into one save</strong>
              </p>
              <div className="esi-landing__sm-choice-row esi-landing__sm-choice-row--merge">
                <button
                  type="button"
                  className="esi-landing__sm-choice-btn esi-landing__sm-choice-btn--branch esi-landing__sm-choice-btn--merge-branch"
                  onClick={() => onMergePick("branch")}
                >
                  <span className="esi-landing__sm-choice-btn-pill">2 copies</span>
                  <span className="esi-landing__sm-choice-btn-k">Keep both</span>
                  <span className="esi-landing__sm-choice-btn-sub">Your door and Alex&apos;s roof stay separate.</span>
                </button>
                <button
                  type="button"
                  className="esi-landing__sm-choice-btn esi-landing__sm-choice-btn--merge esi-landing__sm-choice-btn--merge-fold"
                  onClick={() => onMergePick("merge")}
                >
                  <span className="esi-landing__sm-choice-btn-pill">1 save</span>
                  <span className="esi-landing__sm-choice-btn-k">Combine</span>
                  <span className="esi-landing__sm-choice-btn-sub">One file with door and roof together.</span>
                </button>
              </div>
            </>
          )}
        </div>

        <div className="esi-landing__sm-choice-dock esi-landing__sm-choice-dock--pm" style={{ pointerEvents: mergeChoice && !pmChoice ? "auto" : "none" } as CSSProperties}>
          {mergeChoice && !pmChoice && (
            <>
              <div className="esi-landing__sm-pm-countdown" aria-hidden>
                <span className="esi-landing__sm-pm-countdown-fill" />
              </div>
              <p className="esi-landing__sm-choice-hint esi-landing__sm-choice-hint--pm">
                Tap a path below · auto-restarts from <strong>v06</strong> in a few seconds
              </p>
              <div className="esi-landing__sm-choice-row esi-landing__sm-choice-row--pm">
                <button
                  type="button"
                  className="esi-landing__sm-choice-btn esi-landing__sm-choice-btn--branch esi-landing__sm-choice-btn--pm-restart"
                  onClick={() => onPmPick("restart")}
                >
                  <span className="esi-landing__sm-choice-btn-pill">v06</span>
                  <span className="esi-landing__sm-choice-btn-k">Restart from v06</span>
                  <span className="esi-landing__sm-choice-btn-sub">Anchor memory at the stable line.</span>
                </button>
                <button
                  type="button"
                  className="esi-landing__sm-choice-btn esi-landing__sm-choice-btn--merge esi-landing__sm-choice-btn--pm-stay"
                  onClick={() => onPmPick("continue")}
                >
                  <span className="esi-landing__sm-choice-btn-pill">v12</span>
                  <span className="esi-landing__sm-choice-btn-k">Stay on v12</span>
                  <span className="esi-landing__sm-choice-btn-sub">Keep the ship line · branch later.</span>
                </button>
              </div>
            </>
          )}
        </div>

        <div
          className="esi-landing__sm-rail"
          style={{ opacity: "var(--esi-sm-rail-opacity, 0)" } as CSSProperties}
          aria-hidden
        >
          <div className="esi-landing__sm-rail-origin" aria-hidden>
            <span className="esi-landing__sm-rail-origin-ring" />
            <span className="esi-landing__sm-rail-origin-core" />
            <span className="esi-landing__sm-rail-origin-link" />
          </div>
          <div className="esi-landing__sm-rail-track" />
          <div className="esi-landing__sm-rail-fill" />
          {RAIL_DOTS.slice(0, -1).map((d, idx) => {
            const next = RAIL_DOTS[idx + 1];
            return (
              <div
                key={`link-${d.id}-${next.id}`}
                className="esi-landing__sm-rail-link"
                style={{
                  left: `${d.pos * 100}%`,
                  width: `${(next.pos - d.pos) * 100}%`,
                  ["--link-start" as string]: d.pos.toFixed(3),
                  ["--link-end" as string]: next.pos.toFixed(3),
                } as CSSProperties}
              />
            );
          })}
          {RAIL_DOTS.map((d) => (
            <div
              key={d.id}
              className={`esi-landing__sm-rail-dot${d.id === "v06" || d.id === "v12" ? " esi-landing__sm-rail-dot--pm-choice" : ""}`}
              style={{
                left: `${d.pos * 100}%`,
                ["--dot-pos" as string]: d.pos.toFixed(3),
              } as CSSProperties}
            >
              <span className="esi-landing__sm-rail-dot-circle" />
              <span className="esi-landing__sm-rail-dot-label">{d.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

