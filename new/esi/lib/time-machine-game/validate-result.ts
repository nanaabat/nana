import type { ChallengeDefinition, MoveDirection } from "@/lib/time-machine-game/creation-history";
import { minimumLegalTimeMs, replayDirections } from "@/lib/time-machine-game/creation-history";

export type ObservedMove = {
  direction: MoveDirection;
  /** Server clock when the move was accepted. Client clocks are not an input. */
  receivedAtMs: number;
};

export type ValidationReason = "no_moves" | "illegal_step" | "clock" | "too_fast" | "unsolved";

export type ValidationResult =
  | { ok: true; timeMs: number; moveCount: number }
  | { ok: false; reason: ValidationReason };

/**
 * Replay the accepted move list against the challenge.
 * Time is the span from the server start to the server receipt of the last move.
 */
export function validateCompetitiveResult(input: {
  challenge: ChallengeDefinition;
  startedAtMs: number;
  moves: readonly ObservedMove[];
}): ValidationResult {
  const { challenge, startedAtMs, moves } = input;
  if (moves.length === 0) return { ok: false, reason: "no_moves" };
  if (!Number.isFinite(startedAtMs)) return { ok: false, reason: "clock" };

  let previous = startedAtMs;
  for (const move of moves) {
    if (!Number.isFinite(move.receivedAtMs) || move.receivedAtMs < previous) {
      return { ok: false, reason: "clock" };
    }
    if (move.receivedAtMs - previous < challenge.minMoveGapMs) {
      return { ok: false, reason: "too_fast" };
    }
    previous = move.receivedAtMs;
  }

  const replay = replayDirections(
    challenge,
    moves.map((move) => move.direction),
  );
  if (!replay.ok) return { ok: false, reason: "illegal_step" };
  if (!replay.solved) return { ok: false, reason: "unsolved" };

  const timeMs = moves[moves.length - 1].receivedAtMs - startedAtMs;
  if (timeMs < minimumLegalTimeMs(challenge, moves.length)) {
    return { ok: false, reason: "too_fast" };
  }
  return { ok: true, timeMs, moveCount: moves.length };
}

export function beatsBenchmark(challenge: ChallengeDefinition, timeMs: number): boolean {
  return timeMs < challenge.benchmarkMs;
}
