/**
 * Looking Diff: two Seal stills side by side (visual CAD diff, not text).
 */

export type LookingDiffFrame = {
  stateId: string;
  label: string;
  previewUrl?: string | null;
};

export function lookingDiffPairReady(frames: LookingDiffFrame[]): {
  ok: boolean;
  reason: string;
  left?: LookingDiffFrame;
  right?: LookingDiffFrame;
} {
  if (frames.length < 2) {
    return { ok: false, reason: "Need two Seal stills for Looking Diff" };
  }
  const left = frames[0];
  const right = frames[frames.length - 1];
  if (!left?.stateId || !right?.stateId || left.stateId === right.stateId) {
    return { ok: false, reason: "Pick two different Chronicle frames" };
  }
  return { ok: true, reason: "ok", left, right };
}

export function lookingDiffIndices(count: number, a: number, b: number): { left: number; right: number } {
  const n = Math.max(0, count - 1);
  const left = Math.min(Math.max(0, a), n);
  let right = Math.min(Math.max(0, b), n);
  if (right === left && n > 0) right = left === n ? left - 1 : left + 1;
  return { left, right };
}
