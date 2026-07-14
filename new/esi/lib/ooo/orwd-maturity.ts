/**
 * ORWD vault maturity — honest cold-start vs warm Echo history.
 * @see ../../ooo/docs/ooo-orwd-engine-architecture.md
 */

export type OrwdLearningPhase = "blank" | "warming" | "observing" | "learning" | "personal";
export type OrwdConfidence = "none" | "low" | "medium" | "high";

export type OrwdMaturity = {
  learning_phase: OrwdLearningPhase;
  confidence: OrwdConfidence;
  history_count: number;
  /** True when bigram / CAD model training is allowed (≥3 moments). */
  pattern_ready: boolean;
};

const MIN_PATTERN_HISTORY = 3;

/** Classify how well ORWD knows this vault from chronicle depth alone. */
export function detectOrwdMaturity(historyCount: number): OrwdMaturity {
  const n = Math.max(0, historyCount);
  const pattern_ready = n >= MIN_PATTERN_HISTORY;

  if (n === 0) {
    return { learning_phase: "blank", confidence: "none", history_count: n, pattern_ready };
  }
  if (n <= 2) {
    return { learning_phase: "warming", confidence: "none", history_count: n, pattern_ready };
  }
  if (n <= 9) {
    return { learning_phase: "observing", confidence: "low", history_count: n, pattern_ready };
  }
  if (n <= 29) {
    return { learning_phase: "learning", confidence: "medium", history_count: n, pattern_ready };
  }
  return { learning_phase: "personal", confidence: "high", history_count: n, pattern_ready };
}

/** Hide noisy probability copy until vault has enough history. */
export function shouldShowPatternProbability(maturity: OrwdMaturity): boolean {
  return maturity.confidence === "medium" || maturity.confidence === "high";
}

export function onboardingHintForMaturity(maturity: OrwdMaturity): string {
  switch (maturity.learning_phase) {
    case "blank":
      return "ORWD is listening — model a few moves so Echo can learn your workflow. Explore branches are ready now.";
    case "warming":
      return "Too early for habits — keep modeling or set a design brief (intent + reference image).";
    case "observing":
      return "Early signals only — suggestions improve as Echo history grows.";
    case "learning":
      return "ORWD is learning your CAD habits on this vault.";
    case "personal":
      return "Vault habits are established — suggestions are grounded in your Echo history.";
    default:
      return "";
  }
}
