/** Teams Core list price (per user / month). Checkout adds service fee + Stripe processing. */
export const TEAMS_CORE_MONTHLY_USD = 40;

export const TEAMS_CORE_PRODUCT_KEY = "teams_core" as const;

export const TEAMS_CORE_CHECKOUT_SUCCESS_PATH =
  "/account/plan?checkout=success&product=teams-core";
