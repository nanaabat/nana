/**
 * On-demand monthly cap. Dollar amounts are the user's ceiling, not a made-up
 * price per Mnem. A fixed cap blocks further on-demand only after billed
 * on-demand cents already meet that cap.
 */

export const ON_DEMAND_LIMITS = ["disabled", "10", "25", "50", "100", "unlimited"] as const;

export type OnDemandLimit = (typeof ON_DEMAND_LIMITS)[number];

export function parseOnDemandLimit(raw: unknown): OnDemandLimit | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim().toLowerCase();
  return (ON_DEMAND_LIMITS as readonly string[]).includes(value) ? (value as OnDemandLimit) : null;
}

/** Cents for a fixed cap. Disabled and unlimited have no cent ceiling. */
export function onDemandLimitCents(limit: OnDemandLimit): number | null {
  if (limit === "disabled" || limit === "unlimited") return null;
  return Number(limit) * 100;
}

export type MnemPool = {
  echoUsed: number;
  orwdUsed: number;
  echoIncluded: number | null;
  orwdIncluded: number | null;
  unlimited: boolean;
};

/** Mnems past the included pool. Unlimited plans, including Staff, stay at 0. */
export function onDemandMnemsUsed(pool: MnemPool): number {
  if (pool.unlimited) return 0;
  if (pool.echoIncluded == null && pool.orwdIncluded == null) return 0;
  const echoOver = Math.max(0, pool.echoUsed - (pool.echoIncluded ?? 0));
  const orwdOver = Math.max(0, pool.orwdUsed - (pool.orwdIncluded ?? 0));
  return echoOver + orwdOver;
}

export type OnDemandBurnReason = "included" | "unlimited_plan" | "disabled" | "cap" | "allowed";

export type OnDemandBurnDecision = {
  allowed: boolean;
  onDemand: boolean;
  reason: OnDemandBurnReason;
};

/**
 * Burns that still fit in the included pool are always allowed.
 * Overflow is on-demand: disabled refuses it, unlimited allows it,
 * and a dollar cap refuses it once billed on-demand cents reach the cap.
 */
export function evaluateOnDemandBurn(
  input: MnemPool & {
    limit: OnDemandLimit;
    channel: "echo" | "orwd";
    mnems: number;
    billedOnDemandCents?: number;
  }
): OnDemandBurnDecision {
  const mnems = Math.max(0, Math.floor(input.mnems));
  if (input.unlimited) return { allowed: true, onDemand: false, reason: "unlimited_plan" };
  const included = input.channel === "echo" ? input.echoIncluded : input.orwdIncluded;
  const used = input.channel === "echo" ? input.echoUsed : input.orwdUsed;
  const fits = included == null || used + mnems <= included;
  if (fits) return { allowed: true, onDemand: false, reason: "included" };
  if (input.limit === "disabled") return { allowed: false, onDemand: true, reason: "disabled" };
  if (input.limit === "unlimited") return { allowed: true, onDemand: true, reason: "allowed" };
  const cap = onDemandLimitCents(input.limit);
  const billed = Math.max(0, Math.floor(input.billedOnDemandCents ?? 0));
  if (cap != null && billed >= cap) return { allowed: false, onDemand: true, reason: "cap" };
  return { allowed: true, onDemand: true, reason: "allowed" };
}
