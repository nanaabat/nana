"use client";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

type MergeChoice = "branch" | "merge";
type PmChoice = "restart" | "continue";
type PhaseRange = { start: number; end: number };

const PHASES: PhaseRange[] = [
  { start: 0.0, end: 0.06 }, // 0 blank
  { start: 0.06, end: 0.13 }, // 1 connect
  { start: 0.13, end: 0.2 }, // 2 trace
  { start: 0.2, end: 0.27 }, // 3 draft
  { start: 0.27, end: 0.34 }, // 4 dimension
  { start: 0.34, end: 0.41 }, // 5 fullscreen 3D — curves → door on wireframe car
  { start: 0.41, end: 0.49 }, // 6 alex
  { start: 0.49, end: 0.58 }, // 7 choose gate
  { start: 0.58, end: 0.66 }, // 8 choice outcome
  { start: 0.66, end: 0.74 }, // 9 ship
  { start: 0.74, end: 0.81 }, // 10 client
  { start: 0.81, end: 0.89 }, // 11 pm gate
  { start: 0.89, end: 0.95 }, // 12 pm outcome
  { start: 0.95, end: 1.0 }, // 13 hero
];

const MERGE_RAW_GATE = PHASES[7].end;
const MERGE_STORY_HOLD = MERGE_RAW_GATE - 0.004;
const PM_RAW_GATE = PHASES[11].end;
const PM_STORY_HOLD = PM_RAW_GATE - 0.004;
const AUTO_PICK_DELAY_MS = 2600;
const VIEWPORT_BUILD_ONLY = true;
/**
 * Fullscreen 3D wire stage stays visible until this story fraction (viewport-build mode only).
 * Extends past `PHASES[5].end` so the door-from-curves build can finish on-screen while scrolling.
 */
const CAD_WIRE_VIEWPORT_SCROLL_END = 0.588;
/** Door curves → closed shell: animates from `CAD_DOOR_BUILD_SCROLL_START` → this scroll position (not tied to q5 / “SAM”). */
const CAD_DOOR_BUILD_SCROLL_START = PHASES[5].start + 0.015;
const CAD_DOOR_BUILD_SCROLL_END = 0.47;
/** Fullscreen tail: crash wipe → ESI card → reverse sync → CAD back (non-overlapping story fractions). */
const CAD_CRASH_WIPE_START = CAD_DOOR_BUILD_SCROLL_END + 0.006;
const CAD_CRASH_MELTDOWN_FULL = 0.498;
const CAD_ESI_RECOVER_FULL = 0.514;
const CAD_CRASH_UI_CLEAR = 0.534;
const CAD_RESTORE_START = 0.528;
const CAD_RESTORE_FULL = 0.562;
const CAD_RESTORE_DONE = 0.578;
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

/** Matches `esi-sm-cad-stage-grid` line math in phases 3–4 (LandingScrollMachineRebuilt scene SVGs). */
const CAD_STAGE_GX = 128;
const CAD_STAGE_GY = 82;
const CAD_STAGE_GSTEP = 40;
const CAD_STAGE_TOP = 78;
const CAD_STAGE_BOT = 522;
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
/** Wide + shallow — aspect reads like a low coupe front, not a vertical pod (pairs with LEFT profile). */
const CAR_FRONT_SHELL_D =
  "M 0 -28 C -66 -27 -104 -14 -108 12 C -112 38 -116 70 -118 102 C -120 132 -118 148 -104 156 L -62 160 L 0 158 L 62 160 L 104 156 C 118 148 120 132 118 102 C 116 70 112 38 108 12 C 104 -14 66 -27 0 -28 Z";
const CAR_FRONT_GLASS_D =
  "M -48 -26 Q 0 -31 48 -26 L 56 -14 L 54 2 L -54 2 L -56 -14 Z";
/** Cowl strip between glass and grille (body paint). */
const CAR_FRONT_HEADER_D = "M -86 4 L 86 4 L 86 10 L -86 10 Z";
/** Main grille opening (dark mesh sits inside). */
const CAR_FRONT_GRILLE_D = "M -82 10 L 82 10 L 76 44 L -76 44 Z";
const CAR_FRONT_BUMPER_D = "M -96 44 L 96 44 L 92 56 L -92 56 Z";
const CAR_FRONT_LICENSE_D = "M -22 48 L 22 48 L 22 54 L -22 54 Z";

/** Plan (+X forward, ±Y lateral). Wheel centers ±`CAR_TOP_HALF_LEN` on X; ±`CAR_FRONT_TIRE_OX` on Y. */
const CAR_TOP_HALF_LEN = CAR_WHEELBASE / 2;
/** Smooth coupe plan — symmetric about centerline; tail −X, nose +X. */
const CAR_TOP_BODY_D =
  "M -252 0 C -248 38 -208 78 -138 96 C -58 108 42 108 132 100 C 212 88 246 44 250 0 C 246 -44 212 -88 132 -100 C 42 -108 -58 -108 -138 -96 C -208 -78 -248 -38 -252 0 Z";
/** Hood power bulge / creases. */
const CAR_TOP_HOOD_CREASE_L = "M 188 -14 Q 105 -9 42 -5";
const CAR_TOP_HOOD_CREASE_R = "M 188 14 Q 105 9 42 5";
/** Windshield header (plan). */
const CAR_TOP_WINDSCREEN_D = "M 44 -36 Q 0 -40 -44 -36";
/** Rear screen / deck boundary. */
const CAR_TOP_REAR_SCREEN_D = "M -168 -52 Q -208 -28 -220 0 Q -208 28 -168 52";
/** Cabin roof — slightly wider at windshield than at C-pillar. */
const CAR_TOP_ROOF_D =
  "M 34 -28 L -58 -28 L -88 -22 L -92 0 L -88 22 L -58 28 L 34 28 L 40 22 L 40 -22 Z";
/** Greenhouse glass (plan): single lighter sheet over cabin + hints of quarter glass. */
const CAR_TOP_GLASS_D =
  "M 26 -24 L -54 -24 L -96 -14 L -118 0 L -96 14 L -54 24 L 26 24 L 32 18 L 32 -18 Z";
/** Driver-side door shut line (plan). */
const CAR_TOP_DOOR_SEAM_D = "M 18 -108 Q -8 -52 -22 0 Q -8 52 18 108";
/** Front splitter / chin hint at nose. */
const CAR_TOP_CHIN_D = "M 228 -14 Q 248 0 228 14";
/** Shoulder / beltline — reads as sheetmetal break at small scale. */
const CAR_TOP_SHOULDER_L = "M -155 82 Q -40 92 125 86 Q 198 80 232 66";
const CAR_TOP_SHOULDER_R = "M -155 -82 Q -40 -92 125 -86 Q 198 -80 232 -66";
/** Wheel-well crown (plan): arcs hug tire OD — peak ~tire outer (+RY), keeps bbox tight for scale. */
const CAR_TOP_WHEEL_ARCHES: [string, string][] = [
  ["M 174 118 Q 214 131 254 118", "M 174 -118 Q 214 -131 254 -118"],
  ["M -254 118 Q -214 131 -174 118", "M -254 -118 Q -214 -131 -174 -118"],
];
/** Local half-extent including tires — drives TOP quad scale so nothing clips. */
function carTopPlanBBoxHalf(): { x: number; y: number } {
  const tireHalfX = CAR_TOP_HALF_LEN + CAR_SIDE_WHEEL_RX;
  const tireHalfY = CAR_FRONT_TIRE_OX + CAR_SIDE_WHEEL_RY;
  /** Arc crown sits just outside tire OD (~133); pad stays modest so TOP quad fills the frame. */
  const archHalfY = tireHalfY + 2;
  const pad = 6;
  return {
    x: Math.max(tireHalfX, 258) + pad,
    y: Math.max(tireHalfY, archHalfY) + pad,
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
  { phase: 1, tag: "OPEN CAD", title: "Hover, click, open.", text: "Mouse hovers CAD SOFTWARE on a blank screen; click opens grid workspace.", pos: "tr" },
  {
    phase: 2,
    tag: "SYNC",
    title: "CAD links to ESI.",
    text: "Grid opens and sync resolves into ESI — the hook that later lets you recover when native CAD stops.",
    pos: "tl",
  },
  {
    phase: 3,
    tag: "DRAFT",
    title: "Lines accumulate.",
    text: "Side-view traces and wheels stack up in the workspace before the sheet goes four-up.",
    pos: "tl",
  },
  { phase: 4, tag: "CAD", title: "4-view CAD sheet.", text: "TOP, FRONT, LEFT, and PERSPECTIVE align before full 3D.", pos: "tl" },
  {
    phase: 5,
    tag: "3D",
    title: "Crash, then reverse sync.",
    text: "Fullscreen wire builds the door; CAD can freeze. Re-open the file — reverse sync pulls the last version saved on ESI back onto the canvas.",
    pos: "tl",
  },
  { phase: 7, tag: "CHOOSE", title: "No dead ends.", text: "If user does not choose, we auto-pick and continue.", pos: "mid" },
  { phase: 13, tag: "FIN", title: "Marketing finish.", text: "Calm, premium, readable from first frame.", pos: "br" },
] as const;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function smoothstep01(t: number, edge0: number, edge1: number): number {
  const x = clamp01((t - edge0) / Math.max(1e-6, edge1 - edge0));
  return x * x * (3 - 2 * x);
}

/** Crash → ESI relief → reverse sync → CAD return (all 0..1, scroll-scrubbed in `update`). */
function cadTailChoreography(storyP: number) {
  const meltdownIn = smoothstep01(storyP, CAD_CRASH_WIPE_START, CAD_CRASH_MELTDOWN_FULL);
  const meltdownOut = 1 - smoothstep01(storyP, CAD_CRASH_UI_CLEAR - 0.01, CAD_CRASH_UI_CLEAR + 0.018);
  const meltdownAlpha = meltdownIn * meltdownOut;

  const recoverIn = smoothstep01(storyP, CAD_CRASH_MELTDOWN_FULL - 0.006, CAD_ESI_RECOVER_FULL);
  const recoverOut = 1 - smoothstep01(storyP, CAD_RESTORE_START - 0.004, CAD_RESTORE_START + 0.016);
  const recoverAlpha = recoverIn * recoverOut;

  const restoreUi =
    smoothstep01(storyP, CAD_RESTORE_START, CAD_RESTORE_FULL) *
    (1 - smoothstep01(storyP, CAD_RESTORE_DONE - 0.01, CAD_RESTORE_DONE + 0.012));

  let perspAlpha = 1;
  if (storyP >= CAD_CRASH_WIPE_START) {
    const hide = smoothstep01(storyP, CAD_CRASH_WIPE_START, CAD_CRASH_WIPE_START + 0.016);
    const show = smoothstep01(storyP, CAD_RESTORE_START + 0.018, CAD_RESTORE_FULL + 0.006);
    if (storyP < CAD_RESTORE_START + 0.01) {
      perspAlpha = 1 - hide;
    } else {
      perspAlpha = show;
    }
  }

  return { meltdownAlpha, recoverAlpha, restoreUi, perspAlpha };
}

function phaseOpacity(p: number, start: number, end: number, fade = 0.03): number {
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
  const grilleGradId = `esi-front-grille-${uid}`;
  const fasciaGradId = `esi-front-fascia-${uid}`;
  const chromeGradId = `esi-front-chrome-${uid}`;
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
  const grilleSlatYs = [18, 26, 34];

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
        <linearGradient id={glassGradId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="rgba(130,176,235,0.42)" />
          <stop offset="48%" stopColor="rgba(72,112,188,0.36)" />
          <stop offset="100%" stopColor="rgba(10,18,36,0.82)" />
        </linearGradient>
        <linearGradient id={grilleGradId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="rgba(16,20,32,0.94)" />
          <stop offset="100%" stopColor="rgba(4,6,12,0.98)" />
        </linearGradient>
        <linearGradient id={fasciaGradId} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="rgba(34,42,62,0.88)" />
          <stop offset="100%" stopColor="rgba(6,8,18,0.96)" />
        </linearGradient>
        <linearGradient id={chromeGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="rgba(240,246,255,0.38)" />
          <stop offset="50%" stopColor="rgba(180,196,224,0.18)" />
          <stop offset="100%" stopColor="rgba(120,138,168,0.22)" />
        </linearGradient>
      </defs>
      <ellipse cx={0} cy={148} rx={98} ry={2.8} fill="rgba(0,0,0,0.34)" />
      <path
        d={CAR_FRONT_SHELL_D}
        fill={`url(#${bodyGradId})`}
        stroke="rgba(255,255,255,0.88)"
        strokeWidth={2 / Math.max(sTotal, 0.28)}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d="M -72 -18 Q 0 -12 72 -18"
        fill="none"
        stroke="rgba(255,255,255,0.1)"
        strokeWidth={0.48}
        strokeLinecap="round"
      />
      <path
        d="M -72 -12 L -22 -6"
        fill="none"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth={0.42}
        strokeLinecap="round"
      />
      <path
        d="M 72 -12 L 22 -6"
        fill="none"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth={0.42}
        strokeLinecap="round"
      />
      <line x1={0} y1={-26} x2={0} y2={8} stroke="rgba(255,255,255,0.12)" strokeWidth={0.48} strokeLinecap="round" />
      <path
        d={CAR_FRONT_GLASS_D}
        fill={`url(#${glassGradId})`}
        stroke="rgba(255,255,255,0.34)"
        strokeWidth={1}
        strokeLinejoin="round"
      />
      <path
        d="M -56 -14 L -38 6 L -22 22"
        fill="none"
        stroke="rgba(255,255,255,0.13)"
        strokeWidth={0.42}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 56 -14 L 38 6 L 22 22"
        fill="none"
        stroke="rgba(255,255,255,0.13)"
        strokeWidth={0.42}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M -40 -24 Q 0 -28 40 -24"
        fill="none"
        stroke="rgba(255,255,255,0.26)"
        strokeWidth={0.42}
        strokeLinecap="round"
      />
      <path d={CAR_FRONT_HEADER_D} fill={`url(#${bodyGradId})`} stroke="rgba(255,255,255,0.2)" strokeWidth={0.4} strokeLinejoin="round" />
      <path
        d={CAR_FRONT_GRILLE_D}
        fill={`url(#${grilleGradId})`}
        stroke={`url(#${chromeGradId})`}
        strokeWidth={0.85}
        strokeLinejoin="round"
      />
      {grilleSlatYs.map((y) => (
        <line key={y} x1={-70} y1={y} x2={70} y2={y} stroke="rgba(255,255,255,0.07)" strokeWidth={0.45} strokeLinecap="round" />
      ))}
      <g fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" strokeWidth={0.32}>
        <ellipse cx={-74} cy={-6} rx={10} ry={4} transform="rotate(-8 -74 -6)" />
        <ellipse cx={74} cy={-6} rx={10} ry={4} transform="rotate(8 74 -6)" />
      </g>
      <g fill="rgba(200,220,255,0.78)" stroke="rgba(255,255,255,0.45)" strokeWidth={0.35}>
        <ellipse cx={-74} cy={-6} rx={7} ry={2.8} transform="rotate(-8 -74 -6)" />
        <ellipse cx={74} cy={-6} rx={7} ry={2.8} transform="rotate(8 74 -6)" />
      </g>
      {[-tireCx, tireCx].map((ox) => (
        <g key={ox}>
          <ellipse
            cx={ox}
            cy={tireCy}
            rx={tireRx}
            ry={tireRy}
            fill="rgba(8,12,20,0.97)"
            stroke="rgba(255,255,255,0.74)"
            strokeWidth={1.65}
          />
          <ellipse cx={ox} cy={tireCy} rx={wheelRingRx} ry={wheelRingRy} fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth={1} />
          <circle cx={ox} cy={tireCy} r={hubR} fill="rgba(255,255,255,0.88)" />
        </g>
      ))}
      <path d={CAR_FRONT_BUMPER_D} fill={`url(#${fasciaGradId})`} stroke="rgba(255,255,255,0.32)" strokeWidth={0.55} strokeLinejoin="round" />
      <path
        d={CAR_FRONT_LICENSE_D}
        fill="rgba(10,12,22,0.92)"
        stroke="rgba(255,255,255,0.35)"
        strokeWidth={0.45}
        strokeLinejoin="round"
      />
      <line x1={-14} y1={51} x2={14} y2={51} stroke="rgba(255,255,255,0.12)" strokeWidth={0.35} strokeLinecap="round" />
    </g>
  );
}

/** Orthographic plan: ground read, greenhouse, shut lines, hardware — tuned for small quad legibility. */
function CarTopPlan({ cx, cy, scale }: { cx: number; cy: number; scale: number }) {
  const uid = useId().replace(/:/g, "");
  const bodyGradId = `esi-top-body-${uid}`;
  const roofGradId = `esi-top-roof-${uid}`;
  const glassGradId = `esi-top-glass-${uid}`;
  const tireGradId = `esi-top-tire-${uid}`;
  const s = scale;
  const outline = 2.15 / Math.max(s, 0.22);
  const detail = Math.max(0.42, outline * 0.22);
  const wx = CAR_TOP_HALF_LEN;
  const ty = CAR_FRONT_TIRE_OX;
  const trx = CAR_SIDE_WHEEL_RX;
  const try_ = CAR_SIDE_WHEEL_RY;
  const rimRx = trx * 0.58;
  const rimRy = try_ * 0.58;
  const hubR = trx * 0.22;

  return (
    <g transform={`translate(${cx} ${cy}) scale(${s})`} className="esi-sm-cad-quad-top esi-sm-cad-top-plan">
      <defs>
        <linearGradient id={bodyGradId} x1="0%" y1="0%" x2="92%" y2="78%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.11)" />
          <stop offset="38%" stopColor="rgba(218,228,246,0.08)" />
          <stop offset="100%" stopColor="rgba(148,162,192,0.07)" />
        </linearGradient>
        <linearGradient id={roofGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(120,168,220,0.2)" />
          <stop offset="100%" stopColor="rgba(22,34,54,0.22)" />
        </linearGradient>
        <linearGradient id={glassGradId} x1="40%" y1="0%" x2="60%" y2="100%">
          <stop offset="0%" stopColor="rgba(170,210,255,0.14)" />
          <stop offset="55%" stopColor="rgba(90,140,210,0.1)" />
          <stop offset="100%" stopColor="rgba(40,70,120,0.12)" />
        </linearGradient>
        <radialGradient id={tireGradId} cx="35%" cy="35%" r="65%">
          <stop offset="0%" stopColor="rgba(42,48,62,0.95)" />
          <stop offset="100%" stopColor="rgba(6,10,18,0.98)" />
        </radialGradient>
      </defs>
      {/* Ground pool — anchors silhouette */}
      <ellipse cx={8} cy={2} rx={198} ry={36} fill="rgba(0,0,0,0.18)" stroke="none" />
      <path d={CAR_TOP_BODY_D} fill={`url(#${bodyGradId})`} stroke="none" />
      <path
        d={CAR_TOP_BODY_D}
        fill="none"
        stroke="rgba(255,255,255,0.38)"
        strokeWidth={outline * 1.06}
        strokeLinejoin="round"
        opacity={0.82}
      />
      <path
        d={CAR_TOP_BODY_D}
        fill="none"
        stroke="rgba(248,252,255,0.97)"
        strokeWidth={outline}
        strokeLinejoin="round"
      />
      <path
        d={CAR_TOP_GLASS_D}
        fill={`url(#${glassGradId})`}
        stroke="rgba(255,255,255,0.28)"
        strokeWidth={detail}
        strokeLinejoin="round"
      />
      <path
        d={CAR_TOP_ROOF_D}
        fill={`url(#${roofGradId})`}
        stroke="rgba(255,255,255,0.26)"
        strokeWidth={detail * 1.05}
        strokeLinejoin="round"
      />
      <path d={CAR_TOP_CHIN_D} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth={detail} strokeLinecap="round" />
      <path d={CAR_TOP_SHOULDER_L} fill="none" stroke="rgba(255,255,255,0.095)" strokeWidth={detail * 0.7} strokeLinecap="round" />
      <path d={CAR_TOP_SHOULDER_R} fill="none" stroke="rgba(255,255,255,0.095)" strokeWidth={detail * 0.7} strokeLinecap="round" />
      <path d={CAR_TOP_HOOD_CREASE_L} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={detail * 0.95} strokeLinecap="round" />
      <path d={CAR_TOP_HOOD_CREASE_R} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={detail * 0.95} strokeLinecap="round" />
      <path d={CAR_TOP_WINDSCREEN_D} fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={detail * 1.2} strokeLinecap="round" />
      <path d={CAR_TOP_REAR_SCREEN_D} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth={detail * 0.9} strokeLinecap="round" />
      <path
        d={CAR_TOP_DOOR_SEAM_D}
        fill="none"
        stroke="rgba(255,255,255,0.1)"
        strokeWidth={detail * 0.78}
        strokeDasharray="5 7"
        strokeLinecap="round"
      />
      <ellipse cx={-132} cy={58} rx={5} ry={4.5} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.22)" strokeWidth={0.35} />
      <ellipse cx={166} cy={-96} rx={6} ry={11} fill="rgba(18,24,38,0.82)" stroke="rgba(255,255,255,0.32)" strokeWidth={0.42} />
      <ellipse cx={166} cy={96} rx={6} ry={11} fill="rgba(18,24,38,0.82)" stroke="rgba(255,255,255,0.32)" strokeWidth={0.42} />
      {CAR_TOP_WHEEL_ARCHES.map(([dL, dR], idx) => (
        <g key={`arch-${idx}`}>
          <path d={dL} fill="none" stroke="rgba(255,255,255,0.075)" strokeWidth={detail * 0.6} strokeLinecap="round" />
          <path d={dR} fill="none" stroke="rgba(255,255,255,0.075)" strokeWidth={detail * 0.6} strokeLinecap="round" />
        </g>
      ))}
      {[
        [wx, ty],
        [wx, -ty],
        [-wx, ty],
        [-wx, -ty],
      ].map(([px, py], i) => (
        <g key={i}>
          <ellipse cx={px} cy={py} rx={trx} ry={try_} fill={`url(#${tireGradId})`} stroke="rgba(255,255,255,0.62)" strokeWidth={1.2} />
          <ellipse cx={px} cy={py} rx={rimRx} ry={rimRy} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={0.85} />
          <circle cx={px} cy={py} r={hubR} fill="rgba(235,240,255,0.9)" stroke="rgba(255,255,255,0.35)" strokeWidth={0.4} />
        </g>
      ))}
      <circle cx={250} cy={0} r={1.9} fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.28)" strokeWidth={0.32} />
      <circle cx={-252} cy={0} r={1.5} fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.18)" strokeWidth={0.28} />
      <line x1={-248} y1={0} x2={252} y2={0} stroke="rgba(255,255,255,0.1)" strokeWidth={detail * 0.85} strokeDasharray="8 7" strokeLinecap="round" />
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
  const rightBound = 1072 - axisPad;
  const topBound = CAD_STAGE_TOP + axisPad;
  const rows = Math.max(
    1,
    Math.floor(
      Math.min(
        (rightBound - perspAxis.x) / Math.max(perspVecY.x, 1e-6),
        (perspAxis.y - topBound) / Math.max(-perspVecY.y, 1e-6),
      ),
    ),
  );
  const cols = Math.max(
    2,
    Math.floor((rightBound - perspAxis.x - perspVecY.x * rows) / Math.max(perspVecX.x, 1e-6)),
  );
  const zLevels = Math.max(
    2,
    Math.min(6, Math.floor((perspAxis.y - topBound) / Math.max(orthoStep, 1e-6))),
  );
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
        <g className="esi-sm-cad-stage-grid" aria-hidden>
          {Array.from({ length: 24 }, (_, i) => (
            <line key={`pv-v-${i}`} x1={128 + i * 40} y1={78} x2={128 + i * 40} y2={522} stroke="rgba(255,255,255,0.06)" strokeWidth="1" strokeDasharray="2 6" />
          ))}
          {Array.from({ length: 11 }, (_, i) => (
            <line key={`pv-h-${i}`} x1={128} y1={82 + i * 40} x2={1072} y2={82 + i * 40} stroke="rgba(255,255,255,0.06)" strokeWidth="1" strokeDasharray="2 6" />
          ))}
        </g>
        <g className="esi-sm-cad-plane-grid">
          {Array.from({ length: rows + 1 }, (_, iy) =>
            Array.from({ length: zLevels + 1 }, (_, iz) => {
              const a = perspP3(0, iy, iz);
              const b = perspP3(cols, iy, iz);
              return <line key={`pf-x-${iy}-${iz}`} className={`esi-sm-cad-grid-line ${(iy + iz) % 2 === 0 ? "esi-sm-cad-grid-line--major" : ""}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
            }),
          )}
          {Array.from({ length: cols + 1 }, (_, ix) =>
            Array.from({ length: zLevels + 1 }, (_, iz) => {
              const a = perspP3(ix, 0, iz);
              const b = perspP3(ix, rows, iz);
              return <line key={`pf-y-${ix}-${iz}`} className={`esi-sm-cad-grid-line ${(ix + iz) % 2 === 0 ? "esi-sm-cad-grid-line--major" : ""}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
            }),
          )}
          {Array.from({ length: cols + 1 }, (_, ix) =>
            Array.from({ length: rows + 1 }, (_, iy) => {
              const a = perspP3(ix, iy, 0);
              const b = perspP3(ix, iy, zLevels);
              return <line key={`pf-z-${ix}-${iy}`} className={`esi-sm-cad-grid-line ${(ix + iy) % 3 === 0 ? "esi-sm-cad-grid-line--major" : ""}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
            }),
          )}
        </g>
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

function SceneFrame({ i, children }: { i: number; children: React.ReactNode }) {
  return (
    <div className={`esi-landing__sm-scene esi-landing__sm-scene--p${i}`} style={{ opacity: `var(--esi-sm-p${i})` } as CSSProperties} aria-hidden>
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
      /** Keep CAD sheet + fullscreen wire on until `CAD_WIRE_VIEWPORT_SCROLL_END` so the door build can play out. */
      const viewportSheetOpacity = VIEWPORT_BUILD_ONLY
        ? phaseOpacity(storyP, PHASES[4].start, CAD_WIRE_VIEWPORT_SCROLL_END)
        : 0;
      /** Fade 4-view out and fullscreen perspective (scene 5) in — q5 eases zoom; door uses `--esi-sm-door-phase` from scroll span. */
      const q5Cross = q5 * q5 * (3 - 2 * q5);
      const viewportTailFade = VIEWPORT_BUILD_ONLY
        ? 1 - smoothstep01(storyP, CAD_RESTORE_DONE, CAD_WIRE_VIEWPORT_SCROLL_END)
        : 1;
      const sheetPhaseOut = VIEWPORT_BUILD_ONLY ? viewportSheetOpacity * (1 - q5Cross) * viewportTailFade : 0;
      const perspPhaseIn = VIEWPORT_BUILD_ONLY ? viewportSheetOpacity * q5Cross * viewportTailFade : 0;
      const postViewportHold = clamp01((q4 - 0.9) * 10);
      for (let i = 0; i < 14; i += 1) {
        const r = PHASES[i];
        const baseOpacity = phaseOpacity(storyP, r.start, r.end);
        const stagedOpacity = VIEWPORT_BUILD_ONLY
          ? i < 4
            ? baseOpacity
            : i === 4
              ? sheetPhaseOut
              : i === 5
                ? perspPhaseIn
                : 0
          : i >= 5
            ? baseOpacity * postViewportHold
            : baseOpacity;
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
      /** 0→1 over scroll span only: loft curves, then panel (see `CAD_DOOR_BUILD_*`). Independent of q5 easing. */
      const doorBuildDen = Math.max(1e-6, CAD_DOOR_BUILD_SCROLL_END - CAD_DOOR_BUILD_SCROLL_START);
      const doorPhase = clamp01((storyP - CAD_DOOR_BUILD_SCROLL_START) / doorBuildDen);
      section.style.setProperty("--esi-sm-door-phase", doorPhase.toFixed(4));
      const tail = cadTailChoreography(storyP);
      section.style.setProperty("--esi-sm-crash-meltdown-a", tail.meltdownAlpha.toFixed(4));
      section.style.setProperty("--esi-sm-crash-recover-a", tail.recoverAlpha.toFixed(4));
      section.style.setProperty("--esi-sm-restore-ui", tail.restoreUi.toFixed(4));
      section.style.setProperty("--esi-sm-persp-geom-alpha", tail.perspAlpha.toFixed(4));
      /** Keep LEFT profile at its settled fold while q4 eases out and phase 5 (fullscreen 3D) begins. */
      const cadSideFoldEased = VIEWPORT_BUILD_ONLY && q5 > 0.03 ? 1 : q4Smooth;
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
      className={`esi-landing__sm esi-landing__sm--viewport-build ${mergeChoice ? `esi-landing__sm--merge-${mergeChoice}` : ""} ${pmChoice ? `esi-landing__sm--pm-${pmChoice}` : ""}`}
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
                    {Array.from({ length: 24 }, (_, i) => (
                      <line
                        key={`v-${i}`}
                        x1={128 + i * 40}
                        y1={78}
                        x2={128 + i * 40}
                        y2={522}
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="1"
                        strokeDasharray="2 6"
                      />
                    ))}
                    {Array.from({ length: 11 }, (_, i) => (
                      <line
                        key={`h-${i}`}
                        x1={128}
                        y1={82 + i * 40}
                        x2={1072}
                        y2={82 + i * 40}
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="1"
                        strokeDasharray="2 6"
                      />
                    ))}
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
                {Array.from({ length: 24 }, (_, i) => (
                  <line
                    key={`v2-${i}`}
                    x1={128 + i * 40}
                    y1={78}
                    x2={128 + i * 40}
                    y2={522}
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="1"
                    strokeDasharray="2 6"
                  />
                ))}
                {Array.from({ length: 11 }, (_, i) => (
                  <line
                    key={`h2-${i}`}
                    x1={128}
                    y1={82 + i * 40}
                    x2={1072}
                    y2={82 + i * 40}
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="1"
                    strokeDasharray="2 6"
                  />
                ))}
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
                  <g className="esi-sm-cad-stage-grid" aria-hidden>
                    {Array.from({ length: 24 }, (_, i) => (
                      <line
                        key={`v3-${i}`}
                        x1={128 + i * 40}
                        y1={78}
                        x2={128 + i * 40}
                        y2={522}
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="1"
                        strokeDasharray="2 6"
                      />
                    ))}
                    {Array.from({ length: 11 }, (_, i) => (
                      <line
                        key={`h3-${i}`}
                        x1={128}
                        y1={82 + i * 40}
                        x2={1072}
                        y2={82 + i * 40}
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="1"
                        strokeDasharray="2 6"
                      />
                    ))}
                  </g>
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
                  <g className="esi-sm-cad-stage-grid" aria-hidden>
                    {Array.from({ length: 24 }, (_, i) => (
                      <line
                        key={`v4-${i}`}
                        x1={128 + i * 40}
                        y1={78}
                        x2={128 + i * 40}
                        y2={522}
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="1"
                        strokeDasharray="2 6"
                      />
                    ))}
                    {Array.from({ length: 11 }, (_, i) => (
                      <line
                        key={`h4-${i}`}
                        x1={128}
                        y1={82 + i * 40}
                        x2={1072}
                        y2={82 + i * 40}
                        stroke="rgba(255,255,255,0.06)"
                        strokeWidth="1"
                        strokeDasharray="2 6"
                      />
                    ))}
                  </g>
                  <CadFourViewport />
                </svg>
              </SceneFrame>
              <SceneFrame i={5}>
                <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg esi-landing__sm-svg--persp-crash">
                  <CadPerspectiveFocus />
                  <g className="esi-sm-cad-restore-pull" aria-hidden>
                    <path
                      className="esi-sm-cad-from-esi-path"
                      pathLength={1}
                      d="M 318 520 C 398 524 508 498 600 488"
                      fill="none"
                      stroke="rgba(255,255,255,0.42)"
                      strokeWidth={1.35}
                      strokeDasharray="3 7"
                    />
                    <circle className="esi-sm-cad-from-esi-node" cx={318} cy={520} r={4.5} />
                    <circle className="esi-sm-cad-from-esi-ping" cx={318} cy={520} r={7} />
                    <circle className="esi-sm-cad-from-esi-pulse" r={2.8}>
                      <animateMotion dur="1.35s" repeatCount="indefinite" path="M 318 520 C 398 524 508 498 600 488" />
                    </circle>
                    <text
                      className="esi-sm-cad-from-esi-label esi-sm-cad-from-esi-label--esi"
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
                      className="esi-sm-cad-from-esi-label esi-sm-cad-from-esi-label--cad"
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
                      className="esi-sm-cad-restore-kicker"
                      x={600}
                      y={548}
                      textAnchor="middle"
                      fontSize={9.5}
                      letterSpacing={3}
                      fill="rgba(230,230,232,0.72)"
                    >
                      REVERSE SYNC · PULL INTO OPEN FILE
                    </text>
                    <text
                      className="esi-sm-cad-reopen-badge"
                      x={600}
                      y={102}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={600}
                      letterSpacing={4}
                      fill="rgba(248,248,250,0.9)"
                    >
                      CAD FILE REOPENED
                    </text>
                  </g>
                  <g className="esi-sm-cad-crash-meltdown" aria-hidden>
                    <rect className="esi-sm-cad-crash-veil" x={128} y={78} width={944} height={444} fill="rgba(0,0,0,0.5)" stroke="none" />
                    <g className="esi-sm-cad-crash-shimmer">
                      {[0, 1, 2, 3, 4, 5].map((n) => (
                        <rect
                          key={`sh-${n}`}
                          className="esi-sm-cad-crash-shimmer-row"
                          x={140}
                          y={110 + n * 58}
                          width={922}
                          height={4 + (n % 3) * 2}
                          fill="rgba(255,255,255,0.07)"
                          style={{ animationDelay: `${n * 0.14}s` }}
                        />
                      ))}
                    </g>
                    <g className="esi-sm-cad-crash-faux-window">
                      <rect
                        x={354}
                        y={118}
                        width={492}
                        height={302}
                        rx={14}
                        fill="rgba(22,22,26,0.96)"
                        stroke="rgba(255,255,255,0.1)"
                        strokeWidth={1.05}
                      />
                      <rect x={354} y={118} width={492} height={40} rx={14} fill="rgba(30,30,34,0.98)" stroke="none" />
                      <circle cx={384} cy={138} r={8} fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.28)" strokeWidth={1} />
                      <circle cx={410} cy={138} r={8} fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.26)" strokeWidth={1} />
                      <circle cx={436} cy={138} r={8} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.42)" strokeWidth={1} />
                      <text x={456} y={142} textAnchor="start" fontSize={11} letterSpacing={2} fill="rgba(245,245,247,0.88)">
                        CAD DESIGN SUITE
                      </text>
                      <text x={812} y={142} textAnchor="end" fontSize={9} letterSpacing={1} fill="rgba(255,255,255,0.42)">
                        unsaved ●
                      </text>
                      <rect x={374} y={172} width={452} height={236} rx={8} fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" strokeWidth={1} />
                      <text
                        x={600}
                        y={258}
                        textAnchor="middle"
                        fontSize={22}
                        fontWeight={700}
                        letterSpacing={5}
                        fill="rgba(252,252,254,0.94)"
                        className="esi-sm-cad-crash-meltdown__title"
                      >
                        NOT RESPONDING
                      </text>
                      <text
                        x={600}
                        y={294}
                        textAnchor="middle"
                        fontSize={11.5}
                        letterSpacing={1.6}
                        fill="rgba(230,230,232,0.62)"
                      >
                        CAD KERNEL FROZE · WINDOWS IS WAITING · DATA AT RISK
                      </text>
                      <ellipse
                        cx={600}
                        cy={350}
                        rx={118}
                        ry={42}
                        className="esi-sm-cad-crash-hung-spinner"
                        stroke="rgba(255,255,255,0.16)"
                        strokeWidth={4}
                        strokeDasharray="68 92"
                        strokeLinecap="round"
                        fill="none"
                      />
                      <line x1={518} y1={322} x2={682} y2={382} stroke="rgba(255,255,255,0.18)" strokeWidth={1} strokeDasharray="4 6" />
                    </g>
                    <g transform="translate(892 278)">
                      <g className="esi-sm-cad-crash-frustration">
                        <circle cx={0} cy={0} r={38} fill="rgba(240,240,242,0.14)" stroke="rgba(255,255,255,0.22)" strokeWidth={1} />
                        <ellipse cx={-14} cy={-6} rx={11} ry={10} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.34)" strokeWidth={0.8} />
                        <ellipse cx={14} cy={-6} rx={11} ry={10} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.34)" strokeWidth={0.8} />
                        <ellipse cx={-13} cy={-4} rx={4} ry={5} fill="rgba(28,28,30,0.85)" stroke="none" />
                        <ellipse cx={15} cy={-4} rx={4} ry={5} fill="rgba(28,28,30,0.85)" stroke="none" />
                        <path d="M -18 16 Q 0 4 18 16" fill="none" stroke="rgba(255,255,255,0.32)" strokeWidth={2} strokeLinecap="round" />
                        <path d="M -16 18 Q -6 42 -4 74" stroke="rgba(255,255,255,0.52)" strokeWidth={2} fill="none" strokeLinecap="round" />
                        <circle cx="-5" cy={78} r={6} stroke="rgba(255,255,255,0.35)" strokeWidth={1} fill="rgba(255,255,255,0.04)" strokeDasharray="3 8" />
                        <path d="M 22 34 Q 32 76 58 118" stroke="rgba(255,255,255,0.5)" strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.92} />
                        <path d="M 24 118 Q 30 146 54 174" stroke="rgba(255,255,255,0.32)" strokeWidth={1.4} fill="none" strokeLinecap="round" />
                        <text
                          x={0}
                          y={108}
                          textAnchor="middle"
                          transform="rotate(-8 0 108)"
                          fontSize={9}
                          letterSpacing={4}
                          fill="rgba(235,235,238,0.78)"
                        >
                          !
                        </text>
                        <text x={0} y={186} textAnchor="middle" fontSize={10} letterSpacing={1.35} fill="rgba(210,210,212,0.75)">
                          WHY NOW…?!
                        </text>
                      </g>
                    </g>
                  </g>
                  <g className="esi-sm-cad-crash-recover" aria-hidden>
                    <rect
                      className="esi-sm-cad-crash-recover__ambient"
                      x={326}
                      y={386}
                      width={548}
                      height={168}
                      rx={22}
                      fill="rgba(255,255,255,0.04)"
                      stroke="rgba(255,255,255,0.12)"
                      strokeWidth={1.2}
                    />
                    <rect
                      className="esi-sm-cad-crash-recover__surface"
                      x={344}
                      y={398}
                      width={512}
                      height={144}
                      rx={16}
                      fill="rgba(26,26,28,0.94)"
                      stroke="rgba(255,255,255,0.16)"
                      strokeWidth={1.35}
                    />
                    <circle
                      className="esi-sm-cad-crash-recover__ping"
                      cx={382}
                      cy={434}
                      r={11}
                      fill="rgba(255,255,255,0.06)"
                      stroke="rgba(255,255,255,0.5)"
                      strokeWidth={1.15}
                    />
                    <text x={600} y={438} textAnchor="middle" fontSize={12.8} fontWeight={700} letterSpacing={4.4} fill="rgba(252,252,254,0.96)">
                      CAD CRASHED — ESI IS HERE
                    </text>
                    <text x={600} y={472} textAnchor="middle" fontSize={10.8} letterSpacing={2} fill="rgba(225,225,227,0.78)">
                      CONNECTED · FRUSTRATION STOPS HERE
                    </text>
                    <text x={600} y={498} textAnchor="middle" fontSize={10} fontWeight={600} letterSpacing={1.15} fill="rgba(200,200,202,0.88)">
                      Recover what you forgot to save — pull it straight from ESI.
                    </text>
                    <text x={600} y={524} textAnchor="middle" fontSize={8.8} letterSpacing={1.15} fill="rgba(172,172,174,0.72)">
                      OPEN ESI HISTORY · RESTORE LAST SESSION
                    </text>
                  </g>
                </svg>
              </SceneFrame>
              <SceneFrame i={6}>
                <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
                  <Car3D />
                  <rect x="730" y="104" width="290" height="52" rx="26" fill="rgba(16,20,30,0.94)" stroke="rgba(176,214,255,0.4)" />
                  <text x="875" y="136" textAnchor="middle" fontSize="11" fill="rgba(220,238,255,0.9)">
                    ALEX · GRAPHIC UPDATE
                  </text>
                </svg>
              </SceneFrame>
              <SceneFrame i={7}>
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
              <rect x="118" y="112" width="420" height="340" rx="14" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.33)" strokeDasharray="6 5" />
              <text x="328" y="172" textAnchor="middle" fontSize="14" letterSpacing="4" fill="rgba(255,255,255,0.9)">BRANCH</text>
              <line x1="188" y1="242" x2="468" y2="242" stroke="rgba(255,255,255,0.36)" strokeDasharray="5 6" />
              <line x1="188" y1="286" x2="468" y2="286" stroke="rgba(255,255,255,0.36)" strokeDasharray="5 6" />
              <rect x="662" y="112" width="420" height="340" rx="14" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.45)" />
              <text x="872" y="172" textAnchor="middle" fontSize="14" letterSpacing="4" fill="rgba(255,255,255,0.95)">MERGE</text>
              <Car3D x={704} y={252} scale={0.46} />
            </svg>
              </SceneFrame>
              <SceneFrame i={8}>
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
              {mergeChoice === "branch" ? (
                <>
                  <Car3D x={100} y={220} scale={0.56} />
                  <Car3D x={620} y={220} scale={0.56} yaw={0.46} />
                </>
              ) : (
                <Car3D x={170} y={178} scale={0.88} yaw={0.46} />
              )}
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
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
              <Car3D x={212} y={210} scale={0.8} yaw={0.4} />
              <text x="600" y="132" textAnchor="middle" fontSize="12" letterSpacing="3" fill="rgba(255,255,255,0.84)">
                CLIENT REQUESTS A PIVOT
              </text>
            </svg>
              </SceneFrame>
              <SceneFrame i={11}>
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
              <text x="600" y="218" textAnchor="middle" fontSize="13" letterSpacing="4" fill="rgba(255,255,255,0.92)">
                RESTART FROM v06 OR STAY ON v12
              </text>
              <text x="600" y="246" textAnchor="middle" fontSize="10" letterSpacing="3" fill="rgba(255,255,255,0.46)">
                IF YOU DO NOTHING, IT AUTO-SELECTS IN 2.6s
              </text>
            </svg>
              </SceneFrame>
              <SceneFrame i={12}>
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
              {pmChoice === "continue" ? <Car3D x={170} y={184} scale={0.9} yaw={0.47} /> : <Car3D x={220} y={196} scale={0.86} yaw={0.36} />}
            </svg>
              </SceneFrame>
              <SceneFrame i={13}>
            <svg viewBox="0 0 1200 600" className="esi-landing__sm-svg">
              <rect x="110" y="52" width="980" height="496" rx="24" fill="rgba(10,12,18,0.76)" stroke="rgba(255,255,255,0.18)" />
              <Car3D x={200} y={148} scale={0.88} yaw={0.48} />
              <text x="600" y="532" textAnchor="middle" fontSize="12" letterSpacing="4" fill="rgba(255,255,255,0.52)">
                ONE TIMELINE · MARKETING READY
              </text>
            </svg>
              </SceneFrame>
            </>
          )}
        </div>

        {PANELS.map((panel) => (
          <article key={panel.tag} className={`esi-landing__sm-panel esi-landing__sm-panel--${panel.pos}`} style={{ opacity: `var(--esi-sm-p${panel.phase})` } as CSSProperties}>
            <p className="esi-landing__sm-panel-tag">{panel.tag}</p>
            <p className="esi-landing__sm-panel-body">
              <strong>{panel.title}</strong> {panel.text}
            </p>
          </article>
        ))}

        <div className="esi-landing__sm-choice-dock esi-landing__sm-choice-dock--merge" style={{ pointerEvents: mergeChoice ? "none" : "auto" } as CSSProperties}>
          {!mergeChoice && (
            <>
              <p className="esi-landing__sm-choice-hint">Choose now, or we auto-merge in 2.6s</p>
              <div className="esi-landing__sm-choice-row">
                <button type="button" className="esi-landing__sm-choice-btn esi-landing__sm-choice-btn--branch" onClick={() => onMergePick("branch")}>
                  <span className="esi-landing__sm-choice-btn-k">Branch</span>
                  <span className="esi-landing__sm-choice-btn-sub">Keep a parallel line you own.</span>
                </button>
                <button type="button" className="esi-landing__sm-choice-btn esi-landing__sm-choice-btn--merge" onClick={() => onMergePick("merge")}>
                  <span className="esi-landing__sm-choice-btn-k">Merge</span>
                  <span className="esi-landing__sm-choice-btn-sub">Fold both updates into one line.</span>
                </button>
              </div>
            </>
          )}
        </div>

        <div className="esi-landing__sm-choice-dock esi-landing__sm-choice-dock--pm" style={{ pointerEvents: mergeChoice && !pmChoice ? "auto" : "none" } as CSSProperties}>
          {mergeChoice && !pmChoice && (
            <>
              <p className="esi-landing__sm-choice-hint">Choose now, or we auto-restart in 2.6s</p>
              <div className="esi-landing__sm-choice-row">
                <button type="button" className="esi-landing__sm-choice-btn esi-landing__sm-choice-btn--branch" onClick={() => onPmPick("restart")}>
                  <span className="esi-landing__sm-choice-btn-k">Restart from v06</span>
                  <span className="esi-landing__sm-choice-btn-sub">Re-open from the stable anchor.</span>
                </button>
                <button type="button" className="esi-landing__sm-choice-btn esi-landing__sm-choice-btn--merge" onClick={() => onPmPick("continue")}>
                  <span className="esi-landing__sm-choice-btn-k">Stay on v12</span>
                  <span className="esi-landing__sm-choice-btn-sub">Keep ship line and branch later.</span>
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
              className="esi-landing__sm-rail-dot"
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

