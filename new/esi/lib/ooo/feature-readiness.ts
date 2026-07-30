export type FeatureReadinessStage = "hidden" | "internal" | "beta" | "public";

export function getFeatureReadiness(input: {
  surface: string;
  total: number;
  internalMin?: number;
  betaMin?: number;
  publicMin?: number;
  note?: string;
}) {
  const total = Math.max(0, Number(input.total || 0));
  const internalMin = Math.max(0, Number(input.internalMin ?? 1));
  const betaMin = Math.max(internalMin, Number(input.betaMin ?? 3));
  const publicMin = Math.max(betaMin, Number(input.publicMin ?? 15));
  const stage: FeatureReadinessStage =
    total >= publicMin ? "public" : total >= betaMin ? "beta" : total >= internalMin ? "internal" : "hidden";
  return {
    surface: input.surface,
    stage,
    total_records: total,
    thresholds: {
      internal_min_records: internalMin,
      beta_min_records: betaMin,
      public_min_records: publicMin,
    },
    note: input.note || null,
  };
}

