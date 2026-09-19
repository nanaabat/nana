import { env } from "@/config/env";
import {
  ACTIVE_SUBSCRIPTION_STATUSES,
  type SubscriptionStatus,
  type SubscriptionSummary,
  type UserSubscriptionRow,
} from "@/types/billing";

/** When true, OOO connect requires active paid subscription (paid beta). */
export function shouldRequirePaidSubscription(): boolean {
  if (env.ESI_BETA_REQUIRE_SUBSCRIPTION === "0") return false;
  if (env.ESI_BETA_REQUIRE_SUBSCRIPTION === "1") return true;
  // Default: require when Stripe is configured (production-like).
  return Boolean(env.STRIPE_SECRET_KEY?.trim());
}

export function isSubscriptionStatusActive(status: SubscriptionStatus): boolean {
  return ACTIVE_SUBSCRIPTION_STATUSES.includes(status);
}

/** True when period end is missing (legacy) or still in the future. */
export function isSubscriptionPeriodOpen(
  currentPeriodEnd: string | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!currentPeriodEnd) return true;
  const endMs = Date.parse(currentPeriodEnd);
  if (!Number.isFinite(endMs)) return true;
  return endMs > nowMs;
}

/**
 * Active paid Stripe rows trust status (webhooks).
 * Complimentary / no-Stripe rows also require current_period_end still open.
 */
export function isSubscriptionRowActive(
  row:
    | Pick<
        UserSubscriptionRow,
        "status" | "stripe_subscription_id" | "current_period_end"
      >
    | null
    | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!row || !isSubscriptionStatusActive(row.status)) return false;
  if (row.stripe_subscription_id) return true;
  return isSubscriptionPeriodOpen(row.current_period_end, nowMs);
}

/** True only when Stripe is actually granting access (not a stale customer id). */
export function hasActiveStripeSeat(
  row:
    | Pick<
        UserSubscriptionRow,
        "status" | "stripe_subscription_id" | "current_period_end"
      >
    | null
    | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!row?.stripe_subscription_id) return false;
  return isSubscriptionRowActive(row, nowMs);
}

export function subscriptionSummaryFromRow(
  row: UserSubscriptionRow | null,
  nowMs: number = Date.now()
): SubscriptionSummary | null {
  if (!row) return null;
  return {
    status: row.status,
    active: isSubscriptionRowActive(row, nowMs),
    current_period_end: row.current_period_end,
    plan: "beta",
  };
}

export type AccessBlockReason = "subscription_inactive" | "subscription_missing";

export function resolveOooAccess(params: {
  requireSubscription: boolean;
  subscription: SubscriptionSummary | null;
  hasCommitModule: boolean;
  /** ESI_ADMIN_EMAILS / team admins unlock beta without Stripe. */
  isStaff?: boolean;
  /**
   * Temporary engineer with Legal “OOO models granted” (and usually a complimentary
   * temp_engineer seat). Unlocks models without Admin OS.
   */
  isTempEngineerOoo?: boolean;
}): { ready: boolean; block_reason?: AccessBlockReason } {
  // Staff / admins unlock Echo + models without Stripe or module quirks.
  if (params.isStaff) {
    return { ready: true };
  }
  if (params.isTempEngineerOoo) {
    return { ready: true };
  }
  if (!params.hasCommitModule) {
    return { ready: false, block_reason: "subscription_inactive" };
  }
  if (!params.requireSubscription) {
    return { ready: true };
  }
  if (!params.subscription?.active) {
    return {
      ready: false,
      block_reason: params.subscription ? "subscription_inactive" : "subscription_missing",
    };
  }
  return { ready: true };
}
