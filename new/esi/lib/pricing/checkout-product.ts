/**
 * Checkout product parsing and helpers for Individual + Teams SKUs.
 */
import {
  getIndividualPlan,
  isIndividualPlanId,
  type IndividualPlanId,
} from "@/lib/pricing/individual-plans";

export type CheckoutProduct =
  | IndividualPlanId
  | "gos"
  | "beta-test"
  | "teams-core";

/** Normalize legacy aliases onto current Individual SKUs. */
export function normalizeCheckoutProduct(product: CheckoutProduct): CheckoutProduct {
  if (product === "gos") return "pro";
  if (product === "beta-test") return "pro-beta";
  return product;
}

export function parseCheckoutProduct(raw: string | null | undefined): CheckoutProduct {
  const key = (raw ?? "").trim().toLowerCase();
  if (key === "teams-core" || key === "teams_core") return "teams-core";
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

/** Pay-only: skip invite UI (Pro / legacy GOS / Teams). */
export function isPayOnlyCheckoutProduct(product: CheckoutProduct): boolean {
  const normalized = normalizeCheckoutProduct(product);
  if (normalized === "teams-core") return true;
  if (isIndividualPlanId(normalized)) {
    return !getIndividualPlan(normalized).inviteRequired;
  }
  return false;
}

export function checkoutProductRequiresInvite(product: CheckoutProduct): boolean {
  const normalized = normalizeCheckoutProduct(product);
  if (!isIndividualPlanId(normalized)) return false;
  return getIndividualPlan(normalized).inviteRequired;
}

export function monthlyUsdForCheckoutProduct(product: CheckoutProduct): number | null {
  const normalized = normalizeCheckoutProduct(product);
  if (normalized === "teams-core") return null;
  if (isIndividualPlanId(normalized)) return getIndividualPlan(normalized).monthlyUsd;
  return null;
}

export function tierIdForCheckoutProduct(
  product: CheckoutProduct
): "pro" | "pro-beta" | "pro-plus" | "plus" | "teams-core" | "gos" | "beta-test" {
  const normalized = normalizeCheckoutProduct(product);
  if (normalized === "teams-core") return "teams-core";
  if (isIndividualPlanId(normalized)) return normalized;
  return "pro";
}
