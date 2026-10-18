/**
 * Checkout product parsing and helpers for Individual + Teams SKUs.
 */
import {
  getIndividualPlan,
  isIndividualPlanId,
  type IndividualPlanId,
} from "@/lib/pricing/individual-plans";
import {
  getTeamsPlan,
  isTeamsPlanId,
  teamsCheckoutSubtotalUsd,
  type TeamsPlanId,
} from "@/lib/pricing/teams-plans";

export type CheckoutProduct =
  | IndividualPlanId
  | TeamsPlanId
  | "gos"
  | "beta-test";

/** Normalize legacy aliases onto current Individual SKUs. */
export function normalizeCheckoutProduct(product: CheckoutProduct): CheckoutProduct {
  if (product === "gos") return "pro";
  if (product === "beta-test") return "pro-beta";
  return product;
}

export function parseCheckoutProduct(raw: string | null | undefined): CheckoutProduct {
  const key = (raw ?? "").trim().toLowerCase();
  if (key === "teams-core" || key === "teams_core") return "teams-core";
  if (key === "teams-beta-core" || key === "teams_beta_core") return "teams-beta-core";
  if (key === "teams-premium" || key === "teams_premium") return "teams-premium";
  if (key === "teams-premium-pack5" || key === "teams_premium_pack5") {
    return "teams-premium-pack5";
  }
  if (key === "gos" || key === "gos_core") return "gos";
  if (key === "beta-test" || key === "beta_test" || key === "beta") return "beta-test";
  if (key === "pro") return "pro";
  if (key === "pro-beta" || key === "pro_beta") return "pro-beta";
  if (key === "pro-plus" || key === "pro_plus" || key === "pro+") return "pro-plus";
  if (key === "plus") return "plus";
  // Default open checkout is Pro (GOS features, no invite).
  return "pro";
}

export function isIndividualCheckoutProduct(
  product: CheckoutProduct
): product is IndividualPlanId {
  return isIndividualPlanId(normalizeCheckoutProduct(product) as string);
}

export function isTeamsCheckoutProduct(product: CheckoutProduct): product is TeamsPlanId {
  return isTeamsPlanId(normalizeCheckoutProduct(product) as string);
}

/** Pay-only: skip invite UI (Pro / legacy GOS only). Teams always need a code. */
export function isPayOnlyCheckoutProduct(product: CheckoutProduct): boolean {
  const normalized = normalizeCheckoutProduct(product);
  if (isTeamsPlanId(normalized)) return false;
  if (isIndividualPlanId(normalized)) {
    return !getIndividualPlan(normalized).inviteRequired;
  }
  return false;
}

export function checkoutProductRequiresInvite(product: CheckoutProduct): boolean {
  const normalized = normalizeCheckoutProduct(product);
  if (isTeamsPlanId(normalized)) return true;
  if (!isIndividualPlanId(normalized)) return false;
  return getIndividualPlan(normalized).inviteRequired;
}

export function monthlyUsdForCheckoutProduct(product: CheckoutProduct): number | null {
  const normalized = normalizeCheckoutProduct(product);
  if (isTeamsPlanId(normalized)) return teamsCheckoutSubtotalUsd(normalized);
  if (isIndividualPlanId(normalized)) return getIndividualPlan(normalized).monthlyUsd;
  return null;
}

export function tierIdForCheckoutProduct(
  product: CheckoutProduct
):
  | "pro"
  | "pro-beta"
  | "pro-plus"
  | "plus"
  | "teams-core"
  | "teams-beta-core"
  | "teams-premium"
  | "teams-premium-pack5"
  | "gos"
  | "beta-test" {
  const normalized = normalizeCheckoutProduct(product);
  if (isTeamsPlanId(normalized)) return normalized;
  if (isIndividualPlanId(normalized)) return normalized;
  return "pro";
}

export function invitePrefixForCheckoutProduct(product: CheckoutProduct): string {
  const normalized = normalizeCheckoutProduct(product);
  if (isTeamsPlanId(normalized)) return getTeamsPlan(normalized).invitePrefix;
  if (isIndividualPlanId(normalized)) {
    return getIndividualPlan(normalized).invitePrefix ?? "ESI";
  }
  return "ESI";
}

export function checkoutDescriptionForProduct(product: CheckoutProduct): string | null {
  const normalized = normalizeCheckoutProduct(product);
  if (isTeamsPlanId(normalized)) return getTeamsPlan(normalized).checkoutDescription;
  if (isIndividualPlanId(normalized)) return getIndividualPlan(normalized).checkoutDescription;
  return null;
}
