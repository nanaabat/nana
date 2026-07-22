/** Paid beta billing types Stripe mirror + invite codes. */

export type SubscriptionStatus =
  | "active"
  | "past_due"
  | "canceled"
  | "incomplete"
  | "incomplete_expired"
  | "trialing"
  | "unpaid";

export type UserSubscriptionRow = {
  user_id: string;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  status: SubscriptionStatus;
  current_period_end: string | null;
  invite_code_id: string | null;
  canceled_at: string | null;
  /** Stripe product key (pro, pro_beta, pro_plus, plus, gos_core, …). */
  product: string | null;
  created_at: string;
  updated_at: string;
};

export type InviteCodeRow = {
  id: string;
  code: string;
  cohort_id: string | null;
  note: string | null;
  /** When true, activates beta without Stripe checkout. */
  complimentary: boolean;
  /** When true, Pro Beta checkout starts a 30-day Stripe trial (first month free). */
  first_month_free: boolean;
  /** When true, code can be used by multiple accounts (test / internal). */
  reusable: boolean;
  redeemed_by: string | null;
  redeemed_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

export type SubscriptionSummary = {
  status: SubscriptionStatus;
  active: boolean;
  current_period_end: string | null;
  plan: "beta";
};

/** @deprecated Use PRO_BETA_MONTHLY_USD from individual-plans. Kept for older imports. */
export const BETA_PRICE_USD = 33.99;

/** Flat Individual checkout: charged amount equals list price. */
export const FLAT_PRICE_FOOTNOTE =
  "Flat monthly price. No service fee or processing add-on at checkout.";

/** @deprecated Prefer FLAT_PRICE_FOOTNOTE. */
export const BETA_PRICE_FOOTNOTE = FLAT_PRICE_FOOTNOTE;

export const ACTIVE_SUBSCRIPTION_STATUSES: SubscriptionStatus[] = ["active", "trialing"];
