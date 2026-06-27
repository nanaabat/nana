/** iPad scroll turn — Image 1 (edge) → Image 3 (face). */

export function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

export function smoothstep(t: number) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/** 0 = thin side profile, 1 = front-facing (Apple Image 3). */
export function chapterTabletTurn(beat: number) {
  return smoothstep(beat);
}

/** Architecture draw syncs as the face opens. */
export function chapterSceneProgress(beat: number) {
  const turn = chapterTabletTurn(beat);
  return clamp01((turn - 0.08) / 0.92);
}

export function pathReveal(p: number, delay: number, dur = 0.32) {
  const t = clamp01((p - delay) / Math.max(0.08, dur));
  return { strokeDasharray: 1, strokeDashoffset: 1 - t };
}

export function fade(p: number, delay: number, dur = 0.28) {
  return clamp01((p - delay) / Math.max(0.08, dur));
}
