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

export function subscriptionSummaryFromRow(
  row: UserSubscriptionRow | null
): SubscriptionSummary | null {
  if (!row) return null;
  return {
    status: row.status,
    active: isSubscriptionStatusActive(row.status),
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
}): { ready: boolean; block_reason?: AccessBlockReason } {
  // Staff / admins unlock Echo + models without Stripe or module quirks.
  if (params.isStaff) {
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
