/**
 * Teams list prices and Stripe product keys.
 * Canonical defs live in lib/pricing/teams-plans.ts.
 */
export {
  TEAMS_CORE_MONTHLY_USD,
  TEAMS_BETA_CORE_MONTHLY_USD,
  TEAMS_PREMIUM_MONTHLY_USD,
  teamsPlans,
} from "@/lib/pricing/teams-plans";

export const TEAMS_CORE_PRODUCT_KEY = "teams_core" as const;
export const TEAMS_BETA_CORE_PRODUCT_KEY = "teams_beta_core" as const;
export const TEAMS_PREMIUM_PRODUCT_KEY = "teams_premium" as const;

export const TEAMS_CORE_CHECKOUT_SUCCESS_PATH =
  "/account/plan?checkout=success&product=teams-core";
export const TEAMS_BETA_CORE_CHECKOUT_SUCCESS_PATH =
  "/account/plan?checkout=success&product=teams-beta-core";
export const TEAMS_PREMIUM_CHECKOUT_SUCCESS_PATH =
  "/account/plan?checkout=success&product=teams-premium";
