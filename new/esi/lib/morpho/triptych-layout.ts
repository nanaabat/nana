import { cellAt, processTypeCount, type Ii1MediaStep, type Ii1ProcessStamp } from "@/lib/morpho/post-formats";

/** How many filled faces at this S: one fills the frame, two split it, three tile it. */
export type TriptychLayout = "one" | "two" | "three";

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

export function pickTriptychLayout(filledCount: number): TriptychLayout {
  if (filledCount <= 1) return "one";
  if (filledCount === 2) return "two";
  return "three";
}
