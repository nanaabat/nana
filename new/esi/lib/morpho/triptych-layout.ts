import {
  cellAt,
  ii1AspectIsWide,
  processTypeCount,
  type Ii1Aspect,
  type Ii1MediaStep,
  type Ii1ProcessStamp,
} from "@/lib/morpho/post-formats";

/** How many filled faces at this S: one fills the frame, two split it, three tile it. */
export type TriptychLayout = "one" | "two" | "three";

/**
 * How those faces sit in the chosen post frame.
 * Tall frames stack bands. Wide frames (16:9 and longer) split columns.
 */
export type TriptychAxis = "split" | "stack";

export type TriptychClass =
  | "one"
  | "two"
  | "three"
  | "two-split"
  | "two-stack"
  | "three-split"
  | "three-stack";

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

/** Create / look-3 preview: keep empty lanes so the 3-up composition is visible. */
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
  return ii1AspectIsWide(aspect) ? "split" : "stack";
}

/** CSS modifier: one full pane, or 2/3 tiled on the axis that fits the post aspect. */
export function pickTriptychClass(filledCount: number, aspect: Ii1Aspect): TriptychClass {
  const layout = pickTriptychLayout(filledCount);
  if (layout === "one") return "one";
  return `${layout}-${triptychAxisForAspect(aspect)}`;
}
