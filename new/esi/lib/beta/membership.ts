import { isSubscriptionStatusActive, subscriptionSummaryFromRow } from "@/lib/billing/require-subscription";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { fetchUserSubscription } from "@/lib/db/subscriptions";

export type BetaMembership = {
  is_beta_engineer: boolean;
  is_staff: boolean;
  plan_label: string;
  subscription_status: string | null;
};

export async function getBetaMembershipForUser(
  userId: string,
  email: string | null | undefined
): Promise<BetaMembership> {
  const isStaff = await isEmailAdmin(email);
  const subRow = await fetchUserSubscription(userId);
  const subscription = subscriptionSummaryFromRow(subRow);
  const isBetaEngineer = Boolean(subscription?.active) || isStaff;

  return {
    is_beta_engineer: isBetaEngineer,
    is_staff: isStaff,
    plan_label: subscription?.active ? "Pro · Beta" : isStaff ? "Staff" : "Free",
    subscription_status: subRow?.status ?? null,
  };
}

export async function isBetaEngineerUser(
  userId: string,
  email: string | null | undefined
): Promise<boolean> {
  if (await isEmailAdmin(email)) return true;
  const subRow = await fetchUserSubscription(userId);
  if (!subRow) return false;
  return isSubscriptionStatusActive(subRow.status);
}
