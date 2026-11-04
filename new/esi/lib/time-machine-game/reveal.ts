import { COMPETITIVE_CHALLENGE } from "@/lib/time-machine-game/challenges";
import { perfectRunDurationMs, type ChallengeDefinition } from "@/lib/time-machine-game/creation-history";

/**
 * Reveal tiers for geometry-v1. Lower verified time unlocks a closer crop of Doud.
 * Thresholds are derived from the stored benchmark and the scripted perfect run:
 *   perfect = 9 * 680 = 6120ms
 *   benchmark = 8600ms
 *   tier 6 at or under the perfect run
 *   tier 5 at or under the midpoint of perfect and benchmark (7360ms)
 *   tier 4 strictly faster than Doud (8599ms)
 *   tier 3 at or under benchmark + 3400 (12000ms)
 *   tier 2 at or under benchmark + 7400 (16000ms)
 *   tier 1 any slower verified finish
 *   tier 0 no verified finish
 * These bounds stay stable for this challenge version. A new version gets its own row.
 */
export type RevealTier = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type RevealThreshold = {
  tier: Exclude<RevealTier, 0>;
  maxMs: number;
  id: "spark" | "profile" | "mass" | "beat" | "close" | "final";
};

export function revealThresholds(challenge: ChallengeDefinition = COMPETITIVE_CHALLENGE): RevealThreshold[] {
  const perfect = perfectRunDurationMs(challenge);
  const bench = challenge.benchmarkMs;
  return [
    { tier: 6, maxMs: perfect, id: "final" },
    { tier: 5, maxMs: Math.round((perfect + bench) / 2), id: "close" },
    { tier: 4, maxMs: bench - 1, id: "beat" },
    { tier: 3, maxMs: bench + 3400, id: "mass" },
    { tier: 2, maxMs: bench + 7400, id: "profile" },
    { tier: 1, maxMs: Number.POSITIVE_INFINITY, id: "spark" },
  ];
}

export function revealTierForTime(timeMs: number | null | undefined, challenge: ChallengeDefinition = COMPETITIVE_CHALLENGE): RevealTier {
  if (timeMs == null || !Number.isFinite(timeMs) || timeMs < 0) return 0;
  for (const row of revealThresholds(challenge)) {
    if (timeMs <= row.maxMs) return row.tier;
  }
  return 1;
}

/** How much of the Doud frame stays hidden. 0 is the full frame. */
export function revealHiddenPercent(tier: RevealTier): number {
  if (tier <= 0) return 100;
  return Math.round((1 - tier / 6) * 100);
}
