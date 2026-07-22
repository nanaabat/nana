/** Stripe trial length for invite codes flagged first_month_free. */
export const FIRST_MONTH_FREE_TRIAL_DAYS = 30;

/** Only Pro Beta invite codes may grant first-month-free. */
export function planAllowsFirstMonthFree(planId: string): boolean {
  return planId === "pro-beta";
}

export function inviteGrantsFirstMonthFree(
  invite: { first_month_free?: boolean } | null | undefined,
  planId: string
): boolean {
  return Boolean(invite?.first_month_free) && planAllowsFirstMonthFree(planId);
}
