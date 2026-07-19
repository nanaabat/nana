import { isEmailAdmin } from "@/lib/auth/require-admin";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { isSubscriptionStatusActive } from "@/lib/billing/require-subscription";
import type { PlanSlug } from "@/types/user";

export {
  canAddProject,
  canUseVaultCollaboration,
  isUnlimitedPlan,
  projectLimitMessage,
  totalProjectStorage,
  vaultCollaborationLimitMessage,
} from "@/lib/billing/plan-gates";

/** Effective plan for vault/state limits (not Stripe SKU slug). */
export async function resolvePlanForUser(
  userId: string,
  email: string | null | undefined
): Promise<PlanSlug> {
  if (await isEmailAdmin(email)) return "staff";
  const subRow = await fetchUserSubscription(userId);
  if (subRow && isSubscriptionStatusActive(subRow.status)) return "beta";
  return "free";
}
