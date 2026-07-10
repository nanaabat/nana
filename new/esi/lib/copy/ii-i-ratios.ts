/**
 * II.I locked frame ratios — every post crops into one of these.
 * UI chrome stays monochrome; only images, files, and profile photos carry color.
 */

export const III_VIEW_RATIOS = {
  /** Tall social frame */
  portrait: {
    id: "portrait" as const,
    label: "Portrait",
    /** CSS aspect-ratio */
    css: "4 / 5",
    /** Hint for capture */
    hint: "4:5",
  },
  /** Wide social frame */
  landscape: {
    id: "landscape" as const,
    label: "Landscape",
    css: "16 / 9",
    hint: "16:9",
  },
} as const;

export type IiiViewRatioId = keyof typeof III_VIEW_RATIOS;

export function isIiiViewRatioId(value: unknown): value is IiiViewRatioId {
  return value === "portrait" || value === "landscape";
}

/** First big media on a process locks the ratio for that process’s multiviews. */
export function resolveProcessRatio(
  ratios: Array<IiiViewRatioId | undefined>,
): IiiViewRatioId {
  for (const r of ratios) {
    if (r) return r;
  }
  return "portrait";
}
