/**
 * II.I locked post sizes — Instagram feed + story frames.
 * First big media on a process locks that process’s hero forever.
 * Process strip thumbs are minis of the same locked ratio.
 * UI chrome stays monochrome; only images, files, and profile photos carry color.
 */

/** Instagram canvas short-edge reference (px). */
export const III_POST_WIDTH = 1080;

export const III_VIEW_RATIOS = {
  /**
   * Instagram portrait feed.
   * 1080 × 1350
   */
  portrait: {
    id: "portrait" as const,
    label: "Portrait",
    css: "4 / 5",
    hint: "4:5",
    width: III_POST_WIDTH,
    height: 1350,
    /** width / height */
    value: 4 / 5,
  },
  /**
   * Instagram landscape feed — locked first style.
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
  /**
   * Instagram Stories / Reels.
   * 1080 × 1920
   */
  story: {
    id: "story" as const,
    label: "9:16",
    css: "9 / 16",
    hint: "9:16",
    width: III_POST_WIDTH,
    height: 1920,
    value: 9 / 16,
  },
} as const;

export type IiiViewRatioId = keyof typeof III_VIEW_RATIOS;

export const III_VIEW_RATIO_IDS = Object.keys(III_VIEW_RATIOS) as IiiViewRatioId[];

export function isIiiViewRatioId(value: unknown): value is IiiViewRatioId {
  return value === "portrait" || value === "landscape" || value === "story";
}

/**
 * Process / Behind strip cells — mini of the locked hero ratio.
 * Wide frames share a thumb height; tall frames share a thumb width.
 */
export function processThumbBox(ratioId: IiiViewRatioId): {
  css: string;
  widthRem: number;
  heightRem: number;
} {
  const ratio = III_VIEW_RATIOS[ratioId];
  if (ratio.value >= 1) {
    const heightRem = 3.15;
    return {
      css: ratio.css,
      widthRem: Number((heightRem * ratio.value).toFixed(2)),
      heightRem,
    };
  }
  const widthRem = 2.55;
  return {
    css: ratio.css,
    widthRem,
    heightRem: Number((widthRem / ratio.value).toFixed(2)),
  };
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
