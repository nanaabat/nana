import { isEmailAdmin } from "@/lib/auth/require-admin";
import {
  fetchUserSubscription,
  fetchUserSubscriptionAdmin,
} from "@/lib/db/subscriptions";
import { isSubscriptionRowActive } from "@/lib/billing/require-subscription";
import { maybeReconcileUserSubscriptionFromStripe } from "@/lib/billing/reconcile-stripe-subscriptions";
import {
  maybeExtendProgramFromPaidSeat,
  maybeHealComplimentarySeatFromProgram,
} from "@/lib/billing/sync-tester-complimentary-seat";
import { individualPlanFromStripeProduct } from "@/lib/pricing/individual-plans";
import { teamsPlanFromStripeProduct } from "@/lib/pricing/teams-plans";
import type { PlanSlug } from "@/types/user";

export {
  canAddProject,
  canUseVaultCollaboration,
  hasReachedCollaboratorCap,
  isUnlimitedCollaborators,
  isUnlimitedPlan,
  projectLimitMessage,
  totalProjectStorage,
  vaultCollaborationLimitMessage,
} from "@/lib/billing/plan-gates";

/** Complimentary beta seats stored as public Pro / GOS should be Pro Beta. */
export function proBetaProductForGosOnlySeat(raw: string | null | undefined): "pro-beta" | null {
  const key = (raw ?? "").trim().toLowerCase();
  if (key === "pro" || key === "gos" || key === "gos_core") return "pro-beta";
  return null;
}

/** Map stored / Stripe product key onto PlanSlug (vault/collab caps). */
export function planSlugFromProduct(raw: string | null | undefined): PlanSlug {
  const key = (raw ?? "").trim().toLowerCase();
  if (key === "staff") return "staff";
  // Complimentary temporary engineer OOO seat (no Admin OS).
  if (key === "temp_engineer") return "beta";
  // Volunteer engineer: Pro Beta caps, never Staff / Admin OS.
  if (key === "volunteer_engineer" || key === "volunteer-engineer") return "beta";
  // Doud Campus student seat, paid or waived. Same vault and model caps as Pro Beta.
  if (key === "doud_campus_student" || key === "doud-campus") return "beta";
  const individual = individualPlanFromStripeProduct(raw);
  if (individual === "pro") return "pro";
  if (individual === "pro-beta") return "beta";
  if (individual === "pro-plus") return "pro_plus";
  if (individual === "plus") return "plus";
  const teams = teamsPlanFromStripeProduct(raw);
  // Teams seats use Pro Beta vault/collab caps.
  if (teams) return "beta";
  // Legacy paid subs without product metadata keep Pro Beta vault/model caps.
  return "beta";
}

/** Effective plan for vault/state limits (not Stripe SKU slug). */
export async function resolvePlanForUser(
  userId: string,
  email: string | null | undefined
): Promise<PlanSlug> {
  if (await isEmailAdmin(email)) return "staff";

  // After AWS RDS wipe / restore, local seats may be missing while Stripe is still active.
  await maybeReconcileUserSubscriptionFromStripe({
    userId,
    email,
  });

  // Paid Stripe seats: keep program_ends_at aligned with the billing period.
  await maybeExtendProgramFromPaidSeat({
    userId,
    email,
  });

  // Accepted testers with an open program window keep complimentary access in sync.
  await maybeHealComplimentarySeatFromProgram({
    userId,
    email,
    force: true,
  });

  const subRow =
    (await fetchUserSubscriptionAdmin(userId)) ??
    (await fetchUserSubscription(userId));
  if (subRow && isSubscriptionRowActive(subRow)) {
    return planSlugFromProduct(subRow.product);
  }
  return "free";
}
