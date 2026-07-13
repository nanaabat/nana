/**
 * Named bundle **tier** codenames (SKUs / composer dropdown).
 * These are **not** OOO core terms — do not use "Chronicle" here; Chronicle is the engine
 * word for history/log (Esi surface: Timeline). See `vocabulary.ts`.
 *
 * @see docs/ooo-vocabulary.md
 */

export const OOO_BUNDLE_TIER_CODENAMES = [
  "moment",
  "echo",
  "trace",
  "snapshot",
  "arc",
] as const;

export type OooBundleTierCodename = (typeof OOO_BUNDLE_TIER_CODENAMES)[number];

/** Human labels for UI selects. */
export const OOO_BUNDLE_TIER_LABELS: Record<OooBundleTierCodename, string> = {
  moment: "Moment",
  echo: "Echo",
  trace: "Trace",
  snapshot: "Snapshot",
  arc: "Arc",
};

/** @deprecated Tier was renamed to avoid colliding with OOO Chronicle (history log). */
export const OOO_BUNDLE_TIER_LEGACY_ALIASES: Record<string, OooBundleTierCodename> = {
  chronicle: "arc",
};

export function normalizeBundleTierCodename(
  value: string | null | undefined
): OooBundleTierCodename {
  const v = (value ?? "moment").trim().toLowerCase();
  const aliased = OOO_BUNDLE_TIER_LEGACY_ALIASES[v];
  if (aliased) return aliased;
  if ((OOO_BUNDLE_TIER_CODENAMES as readonly string[]).includes(v)) {
    return v as OooBundleTierCodename;
  }
  return "moment";
}
