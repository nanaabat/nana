/** Paid beta billing types — Stripe mirror + invite codes. */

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

export const BETA_PRICE_USD = 20;

/** Shown wherever we quote the monthly price — Stripe may add fees and tax. */
export const BETA_PRICE_FOOTNOTE =
  "Estimates include Stripe processing and sales tax by location. Final amounts confirmed on Stripe.";

export const ACTIVE_SUBSCRIPTION_STATUSES: SubscriptionStatus[] = ["active", "trialing"];
