/** Public II.I surfaces: reels vs home feed (user-facing brand, not OOO Chronicle internals). */

export const DOUDING_PATH = "/explore/discover";
export const DOUDING_LABEL = "Douding";

export const DOUDS_DOUDING_PATH = "/explore";
export const DOUDS_DOUDING_LABEL = "Doud's Douding";

export const DOUDING_NAV = {
  douding: { path: DOUDING_PATH, label: DOUDING_LABEL },
  doudsDouding: { path: DOUDS_DOUDING_PATH, label: DOUDS_DOUDING_LABEL },
} as const;
