/**
 * Admin reject reasons for beta applications.
 * Each reason maps to a future-options pipeline category.
 */
export const BETA_REJECTION_REASONS = [
  {
    id: "timing_not_ready",
    label: "Timing: not ready to start now",
    futureCategory: "future_timing",
    futureLabel: "Future · timing",
  },
  {
    id: "wrong_use_case",
    label: "Use case is not a fit for this beta",
    futureCategory: "future_use_case",
    futureLabel: "Future · use case",
  },
  {
    id: "cad_stack_unsupported",
    label: "CAD / tool stack not supported yet",
    futureCategory: "future_tools",
    futureLabel: "Future · tools",
  },
  {
    id: "capacity_full",
    label: "Beta capacity is full right now",
    futureCategory: "future_capacity",
    futureLabel: "Future · capacity",
  },
  {
    id: "low_engagement",
    label: "Could not commit to testing cadence",
    futureCategory: "future_engagement",
    futureLabel: "Future · engagement",
  },
  {
    id: "geography",
    label: "Geography / timezone constraints",
    futureCategory: "future_geo",
    futureLabel: "Future · geography",
  },
  {
    id: "other",
    label: "Other",
    futureCategory: "future_other",
    futureLabel: "Future · other",
  },
] as const;

export type BetaRejectionReasonId = (typeof BETA_REJECTION_REASONS)[number]["id"];
export type BetaFutureCategory =
  (typeof BETA_REJECTION_REASONS)[number]["futureCategory"];

const REASON_BY_ID = new Map(BETA_REJECTION_REASONS.map((r) => [r.id, r]));

export function getRejectionReason(id: string | null | undefined) {
  if (!id) return null;
  return REASON_BY_ID.get(id as BetaRejectionReasonId) ?? null;
}

export function resolveFutureCategory(
  reasonId: string | null | undefined,
): BetaFutureCategory | null {
  return getRejectionReason(reasonId)?.futureCategory ?? null;
}
