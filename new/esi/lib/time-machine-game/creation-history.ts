/**
 * Shared creation history for the homepage puzzle and competitive Time Travel.
 * History is a line. Rewind steps toward the earlier state. Fast forward steps later.
 * The pointer never wraps and never skips.
 */

export type CreationForm = "idea" | "assemble" | "change" | "break";

export type MoveDirection = "rewind" | "fast-forward";

export type HistoryNode = {
  id: string;
  form: CreationForm;
  stamp: string;
};

export type ChallengeDefinition = {
  id: string;
  version: number;
  nodes: readonly HistoryNode[];
  startIndex: number;
  /** Pointer must be here, after requiredVisits have been landed on in order. */
  targetIndex: number;
  requiredVisits: readonly number[];
  /** Client animation lock. The scripted perfect run spends this long on every move. */
  moveLockMs: number;
  /** Server rejects a gap shorter than this. Kept under moveLockMs so a human on the beat is legal. */
  minMoveGapMs: number;
  perfectRun: readonly MoveDirection[];
  /**
   * Doud's benchmark for this challenge version.
   * Stored with the challenge. A finish strictly under this time beats Doud.
   */
  benchmarkMs: number;
};

export function perfectRunDurationMs(challenge: ChallengeDefinition): number {
  return challenge.perfectRun.length * challenge.moveLockMs;
}

export function minimumLegalTimeMs(challenge: ChallengeDefinition, moveCount: number): number {
  return moveCount * challenge.minMoveGapMs;
}

export function applyDirection(
  challenge: ChallengeDefinition,
  index: number,
  visits: readonly number[],
  direction: MoveDirection,
): { ok: true; index: number; visits: number[] } | { ok: false; reason: "edge" } {
  const next = direction === "rewind" ? index - 1 : index + 1;
  if (next < 0 || next >= challenge.nodes.length) return { ok: false, reason: "edge" };
  return { ok: true, index: next, visits: [...visits, next] };
}

/** Required indexes appear in order. Extra landings between them are allowed. */
export function visitsInOrder(visits: readonly number[], required: readonly number[]): boolean {
  if (required.length === 0) return true;
  let cursor = 0;
  for (const visit of visits) {
    if (visit === required[cursor]) cursor += 1;
    if (cursor >= required.length) return true;
  }
  return false;
}

export function isChallengeSolved(
  challenge: ChallengeDefinition,
  visits: readonly number[],
  index: number,
): boolean {
  return index === challenge.targetIndex && visitsInOrder(visits, challenge.requiredVisits);
}

export function initialVisits(challenge: ChallengeDefinition): number[] {
  return [challenge.startIndex];
}

export function replayDirections(
  challenge: ChallengeDefinition,
  directions: readonly MoveDirection[],
):
  | { ok: true; index: number; visits: number[]; solved: boolean }
  | { ok: false; reason: "illegal_step" } {
  let index = challenge.startIndex;
  let visits = initialVisits(challenge);
  for (const direction of directions) {
    const step = applyDirection(challenge, index, visits, direction);
    if (!step.ok) return { ok: false, reason: "illegal_step" };
    index = step.index;
    visits = step.visits;
  }
  return { ok: true, index, visits, solved: isChallengeSolved(challenge, visits, index) };
}

export function formatVerifiedTime(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const seconds = Math.floor(safe / 1000);
  const millis = safe % 1000;
  return `${seconds}.${String(millis).padStart(3, "0")}s`;
}
