/**
 * II.I locked post sizes — Instagram feed frames.
 * First big media on a process locks that process’s hero forever.
 * Process strip thumbs are always square (1:1).
 * UI chrome stays monochrome; only images, files, and profile photos carry color.
 */

/** Instagram feed canvas width (px) — crop targets for Timorph / web upload. */
export const III_POST_WIDTH = 1080;

export const III_VIEW_RATIOS = {
  /**
   * Instagram portrait feed — primary tall post.
   * 1080 × 1350
   */
  portrait: {
    id: "portrait" as const,
    label: "Portrait",
    css: "4 / 5",
    hint: "4:5",
    width: III_POST_WIDTH,
    height: 1350,
    /** numeric w/h for layout math */
    value: 4 / 5,
  },
  /**
   * Instagram landscape feed — the locked “first style” hero.
   * 1080 × 566 (1.91:1)
   */
  landscape: {
    id: "landscape" as const,
    label: "Landscape",
    css: "1.91 / 1",
    hint: "1.91:1",
    width: III_POST_WIDTH,
    height: 566,
    value: 1.91,
  },
} as const;

/** Process / Behind strip cells — always square, like the liked card. */
export const III_PROCESS_THUMB = {
  id: "square" as const,
  label: "Process thumb",
  css: "1 / 1",
  hint: "1:1",
  width: 320,
  height: 320,
  value: 1,
} as const;

export type IiiViewRatioId = keyof typeof III_VIEW_RATIOS;

export function isIiiViewRatioId(value: unknown): value is IiiViewRatioId {
  return value === "portrait" || value === "landscape";
}

/**
 * First big media on a process locks the hero ratio for every later view.
 * Default = landscape (the locked first style).
 */
export function resolveProcessRatio(
  ratios: Array<IiiViewRatioId | undefined>,
): IiiViewRatioId {
  for (const r of ratios) {
    if (r) return r;
  }
  return "landscape";
}
