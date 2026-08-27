import type { Ii1MediaStep, Ii1ProcessStamp } from "@/lib/morpho/post-formats";
import type { Ii1MediaFocal } from "@/lib/morpho/media-focal";

export type CreateProcessCellKey = `${number}-${number}`;

export type CreateProcessCell = {
  previewUrl: string;
  mediaKind: "image" | "video";
  focal?: Ii1MediaFocal;
  focalMatrix?: Ii1MediaFocal;
};

export function createProcessCellKey(typeIndex: number, stepIndex: number): CreateProcessCellKey {
  return `${typeIndex}-${stepIndex}`;
}

/**
 * Build S×T stamps for + create / compose.
 * Empty (type, step) slots stay empty url holes. Face is always T1 (options[0]),
 * never the first filled lane (no vertical/cover borrow into empty cells).
 */
export function composeCreateProcessStamps(
  cells: Partial<Record<string, CreateProcessCell>>,
  stepCount: number,
  typeCount: number,
): Ii1ProcessStamp[] {
  const steps = Math.max(1, stepCount);
  const types = Math.max(1, typeCount);
  return Array.from({ length: steps }, (_, s) => {
    const options: Ii1MediaStep[] = Array.from({ length: types }, (_, t) => {
      const media = cells[createProcessCellKey(t, s)];
      if (!media?.previewUrl) {
        return { id: `${t}-${s}`, url: "", mediaKind: "image" };
      }
      return {
        id: createProcessCellKey(t, s),
        url: media.previewUrl,
        mediaKind: media.mediaKind,
        focal: media.focal,
        focalMatrix: media.focalMatrix,
      };
    });
    const face = options[0]!;
    return { id: `s-${s}`, face, options };
  });
}
