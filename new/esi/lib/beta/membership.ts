import { isSubscriptionRowActive } from "@/lib/billing/require-subscription";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { planLabels } from "@/lib/constants/plans";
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
  // resolvePlanForUser self-heals paid seats from Stripe when the local mirror is missing.
  const plan = await resolvePlanForUser(userId, email);
  const isStaff = plan === "staff" || (await isEmailAdmin(email));
  const subRow = await fetchUserSubscription(userId);
  const isBetaEngineer = plan !== "free" || isStaff;

  return {
    is_beta_engineer: isBetaEngineer,
    is_staff: isStaff,
    plan_label: planLabels[plan] ?? "Free",
    subscription_status: subRow?.status ?? null,
  };
}

export async function isBetaEngineerUser(
  userId: string,
  email: string | null | undefined
): Promise<boolean> {
  if (await isEmailAdmin(email)) return true;
  const plan = await resolvePlanForUser(userId, email);
  if (plan !== "free") return true;
  const subRow = await fetchUserSubscription(userId);
  if (!subRow) return false;
  return isSubscriptionRowActive(subRow);
}
