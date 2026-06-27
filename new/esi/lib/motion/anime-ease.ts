/** Snappy easing — anime-style overshoot and impact timing. */

export function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

/** Back ease-out — classic pop-in with slight overshoot. */
export function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.525;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2;
}

/** Sharp snap for cuts between story beats. */
export function easeInOutSnap(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
}

/** Brief flash at a scroll beat (0–1). */
export function impactFlash(t: number, at: number, width = 0.1): number {
  const d = Math.abs(clamp01(t) - at);
  return d < width ? 1 - d / width : 0;
}
