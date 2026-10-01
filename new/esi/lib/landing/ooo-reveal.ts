/**
 * Scroll math for the homepage OOO reveal (between the Doud notes and the Chronicle).
 * Progress `p` runs 0..1 across the sticky track. The sequence settles at
 * OOO_SEQUENCE_END; the tail resolves the traces into one line before release.
 */
export const OOO_SEQUENCE_END = 0.84;

/**
 * m: 0 = mark centered on screen, 1 = mark in its final slot above the copy.
 * t: 0 = opening scale, 1 = final scale.
 * spread: extra em between the three O's (separation / convergence).
 */
export type OooPose = { m: number; t: number; spread: number };

const KEYS: readonly (OooPose & { q: number })[] = [
  { q: 0, m: 0, t: 0, spread: 0.07 },
  { q: 0.22, m: 0, t: 0, spread: 0 },
  { q: 0.4, m: 0.86, t: 0.86, spread: 0.1 },
  { q: 0.62, m: 0.94, t: 0.94, spread: 0.055 },
  { q: 0.8, m: 1, t: 1, spread: 0.012 },
  { q: 1, m: 1, t: 1, spread: 0 },
];

/** Earlier poses the mark leaves behind as outlines. Older traces sit deeper and fainter. */
export const OOO_TRACES: readonly { at: number; alpha: number; depth: number }[] = [
  { at: 0.06, alpha: 0.2, depth: 0.05 },
  { at: 0.4, alpha: 0.26, depth: 0.12 },
  { at: 0.62, alpha: 0.32, depth: 0.06 },
];

/** Copy and CTA reveal windows, in sequence progress `q`. */
export const OOO_REVEAL = {
  memory: [0.38, 0.5],
  became: [0.58, 0.7],
  settle: [0.72, 0.88],
  learn: [0.8, 0.92],
} as const;

export function oooClamp(v: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

export function oooEase(k: number) {
  const x = oooClamp(k);
  return x * x * (3 - 2 * x);
}

export function oooRamp(v: number, from: number, to: number) {
  return oooEase((v - from) / (to - from));
}

export function oooLerp(a: number, b: number, k: number) {
  return a + (b - a) * k;
}

/** Sequence progress `q` (0..1 over the reveal) and resolve progress `r` (0..1 over the tail). */
export function oooPhase(p: number) {
  const x = oooClamp(p);
  return {
    q: oooClamp(x / OOO_SEQUENCE_END),
    r: oooClamp((x - OOO_SEQUENCE_END) / (1 - OOO_SEQUENCE_END)),
  };
}

export function oooPoseAt(q: number): OooPose {
  const x = oooClamp(q);
  for (let i = 1; i < KEYS.length; i += 1) {
    const a = KEYS[i - 1];
    const b = KEYS[i];
    if (x <= b.q) {
      const k = oooEase((x - a.q) / (b.q - a.q));
      return {
        m: oooLerp(a.m, b.m, k),
        t: oooLerp(a.t, b.t, k),
        spread: oooLerp(a.spread, b.spread, k),
      };
    }
  }
  const last = KEYS[KEYS.length - 1];
  return { m: last.m, t: last.t, spread: last.spread };
}
