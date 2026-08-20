import {
  cellAt,
  processTypeCount,
  type Ii1Aspect,
  type Ii1Collage,
  type Ii1MediaStep,
  type Ii1ProcessStamp,
} from "@/lib/morpho/post-formats";

/** How many filled faces at this S: one fills the frame, two split it, three tile it. */
export type TriptychLayout = "one" | "two" | "three";

/**
 * How those faces sit.
 * Split = row (side by side). Stack = column (one above the other).
 */
export type TriptychAxis = "split" | "stack";

export type { Ii1Collage };

export type TriptychClass =
  | "one"
  | "two"
  | "three"
  | "two-split"
  | "two-stack"
  | "three-split"
  | "three-stack"
  | "three-hero"
  | "three-hero-end"
  | "three-cap"
  | "three-base";

export type CollagePreview = "row" | "col" | "hero" | "hero-end" | "cap" | "base";

export type CollagePlan = {
  count: 1 | 2 | 3;
  axis: TriptychAxis;
  className: TriptychClass;
  collage: Ii1Collage;
  /** CSS aspect-ratio for the post card. Always the chosen single. */
  frameCss: string;
  /** Cluster fills the card, so this matches frameCss. */
  tileCss: string;
  /** Chosen single, e.g. 4:5. Never a grown 12:5 / 16:27 card. */
  ratioLabel: string;
  /** Chip copy: 2 across, 2 + 1, 3 stacked. */
  layoutHint: string;
  preview: CollagePreview;
  /** CSS aspect-ratio of each pane (same as the chosen single). */
  paneCss: string;
  /**
   * Inner cluster aspect when a strip/stack would otherwise stretch faces
   * into skinny towers. The outer card still stays `frameCss`.
   */
  clusterCss: string;
  letterbox: boolean;
};

const UNIT_FRAC: Record<Ii1Aspect, { w: number; h: number }> = {
  portrait: { w: 4, h: 5 },
  "1:1": { w: 1, h: 1 },
  story: { w: 9, h: 16 },
  landscape: { w: 16, h: 9 },
  "1.43:1": { w: 143, h: 100 },
  "1.90:1": { w: 19, h: 10 },
  "2.39:1": { w: 239, h: 100 },
};

const COLLAGE_IDS: ReadonlySet<string> = new Set([
  "ribbon",
  "strip",
  "tower",
  "hero-right",
  "cap",
  "base",
]);

export const II1_COLLAGE_OPTIONS: ReadonlyArray<{
  id: Ii1Collage;
  label: string;
  hint: string;
  minFaces: 2 | 3;
  preview: CollagePreview;
}> = [
  { id: "strip", label: "Horizontal", hint: "Side by side", minFaces: 2, preview: "row" },
  { id: "tower", label: "Vertical", hint: "Stacked", minFaces: 2, preview: "col" },
  { id: "ribbon", label: "Board", hint: "Large left, two right", minFaces: 3, preview: "hero" },
  { id: "hero-right", label: "Board right", hint: "Two left, large right", minFaces: 3, preview: "hero-end" },
  { id: "cap", label: "One over two", hint: "Wide top, pair below", minFaces: 3, preview: "cap" },
  { id: "base", label: "Two over one", hint: "Pair on top, wide below", minFaces: 3, preview: "base" },
];

export function normalizeIi1Collage(raw: string | null | undefined): Ii1Collage {
  const key = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (COLLAGE_IDS.has(key)) return key as Ii1Collage;
  return "ribbon";
}

export function collageOptionsForCount(
  filledCount: number,
): typeof II1_COLLAGE_OPTIONS {
  const n = Math.min(3, Math.max(1, filledCount));
  return II1_COLLAGE_OPTIONS.filter((opt) => n >= opt.minFaces);
}

export function unitFrac(aspect: Ii1Aspect): { w: number; h: number } {
  return UNIT_FRAC[aspect] ?? UNIT_FRAC.portrait;
}

function classNameFor(count: 1 | 2 | 3, collage: Ii1Collage): TriptychClass {
  if (count === 1) return "one";
  if (count === 2) return collage === "tower" ? "two-stack" : "two-split";
  if (collage === "tower") return "three-stack";
  if (collage === "strip") return "three-split";
  if (collage === "hero-right") return "three-hero-end";
  if (collage === "cap") return "three-cap";
  if (collage === "base") return "three-base";
  return "three-hero";
}

function previewFor(count: 1 | 2 | 3, collage: Ii1Collage): CollagePreview {
  const cls = classNameFor(count, collage);
  if (cls === "two-stack" || cls === "three-stack") return "col";
  if (cls === "three-hero-end") return "hero-end";
  if (cls === "three-cap") return "cap";
  if (cls === "three-base") return "base";
  if (cls === "three-hero") return "hero";
  return "row";
}

function layoutHintFor(count: 1 | 2 | 3, className: TriptychClass): string {
  if (count === 1) return "1";
  if (className === "two-stack") return "2 stacked";
  if (className === "two-split") return "2 across";
  if (className === "three-stack") return "3 stacked";
  if (className === "three-split") return "3 across";
  if (className === "three-hero-end") return "board right";
  if (className === "three-cap") return "1 over 2";
  if (className === "three-base") return "2 over 1";
  return "board";
}

function collagePickerMatch(selected: Ii1Collage, option: Ii1Collage, count: number): boolean {
  if (selected === option) return true;
  if (count !== 2 || option !== "strip") return false;
  return selected === "ribbon" || selected === "hero-right" || selected === "cap" || selected === "base";
}

export function isCollageOptionActive(
  selected: Ii1Collage,
  option: Ii1Collage,
  filledCount: number,
): boolean {
  return collagePickerMatch(normalizeIi1Collage(selected), option, filledCount);
}

/**
 * The post card never grows. Horizontal, vertical, and named 3-up frames
 * all fill the chosen portrait or landscape ratio.
 */
export function collageAxisFor(
  _aspect: Ii1Aspect,
  filledCount: number,
  collage: Ii1Collage = "ribbon",
): TriptychAxis {
  const n = Math.min(3, Math.max(1, filledCount));
  if (n <= 1) return "split";
  const kind = normalizeIi1Collage(collage);
  const cls = classNameFor(n === 2 ? 2 : 3, kind);
  return cls.endsWith("stack") ? "stack" : "split";
}

export function collagePlan(
  aspect: Ii1Aspect,
  filledCount: number,
  collage: Ii1Collage = "ribbon",
): CollagePlan {
  const count = (filledCount <= 1 ? 1 : filledCount === 2 ? 2 : 3) as 1 | 2 | 3;
  const unit = unitFrac(aspect);
  const kind = normalizeIi1Collage(collage);
  const className = classNameFor(count, kind);
  const axis: TriptychAxis = className.endsWith("stack") ? "stack" : "split";
  const frameCss = `${unit.w} / ${unit.h}`;
  const ratioLabel = `${unit.w}:${unit.h}`;
  return {
    count,
    axis,
    className,
    collage: kind,
    frameCss,
    tileCss: frameCss,
    ratioLabel,
    layoutHint: layoutHintFor(count, className),
    preview: previewFor(count, kind),
    paneCss: frameCss,
    clusterCss: frameCss,
    letterbox: false,
  };
}

/** All T cells at one S. Main stage skips empties; the matrix keeps holes. */
export function triptychCellsAtStep(
  stamps: Ii1ProcessStamp[],
  stepIndex: number,
  typeCount?: number,
): Array<Ii1MediaStep | null> {
  const n = Math.max(1, typeCount ?? processTypeCount(stamps));
  const step = Math.max(0, Math.min(Math.max(stamps.length, 1) - 1, stepIndex));
  return Array.from({ length: n }, (_, t) => cellAt(stamps, step, t));
}

export function filledTriptychPanes(
  cells: Array<Ii1MediaStep | null>,
): Array<{ typeIndex: number; cell: Ii1MediaStep }> {
  const out: Array<{ typeIndex: number; cell: Ii1MediaStep }> = [];
  for (let t = 0; t < cells.length; t++) {
    const cell = cells[t];
    if (cell?.url) out.push({ typeIndex: t, cell });
  }
  return out;
}

/** Empty cells stay off the stage. keepEmpty is create-preview only and defaults off. */
export function triptychPanesForLook(
  cells: Array<Ii1MediaStep | null>,
  keepEmpty: boolean,
): Array<{ typeIndex: number; cell: Ii1MediaStep | null }> {
  if (!keepEmpty) return filledTriptychPanes(cells);
  return cells.map((cell, typeIndex) => ({ typeIndex, cell }));
}

export function pickTriptychLayout(filledCount: number): TriptychLayout {
  if (filledCount <= 1) return "one";
  if (filledCount === 2) return "two";
  return "three";
}

export function triptychAxisForAspect(aspect: Ii1Aspect): TriptychAxis {
  return collageAxisFor(aspect, 3, "ribbon");
}

/** CSS modifier from filled count, post aspect, and collage. */
export function pickTriptychClass(
  filledCount: number,
  aspect: Ii1Aspect,
  collage: Ii1Collage = "ribbon",
): TriptychClass {
  return collagePlan(aspect, filledCount, collage).className;
}
