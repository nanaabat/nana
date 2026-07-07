import { planLimits, planLabels, planStorageBytes } from "@/lib/constants/plans";
import { isEmailAdmin } from "@/lib/auth/require-admin";
import { fetchUserSubscription } from "@/lib/db/subscriptions";
import { isSubscriptionStatusActive } from "@/lib/billing/require-subscription";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta } from "@/types/project";

/** Effective plan for vault/state limits (not Stripe SKU slug). */
export async function resolvePlanForUser(
  userId: string,
  email: string | null | undefined
): Promise<PlanSlug> {
  if (await isEmailAdmin(email)) return "beta";
  const subRow = await fetchUserSubscription(userId);
  if (subRow && isSubscriptionStatusActive(subRow.status)) return "beta";
  return "free";
}

export function totalProjectStorage(projects: ProjectWithMeta[]): number {
  return projects.reduce((sum, p) => sum + (p.storage_bytes ?? 0), 0);
}

/** Gate new vault creation by plan project cap and account storage quota. */
export function canAddProject(plan: PlanSlug, existing: ProjectWithMeta[]): boolean {
  const limits = planLimits[plan];
  const storageCap = planStorageBytes[plan];
  const usedStorage = totalProjectStorage(existing);

  if (existing.length >= limits.projects) return false;
  if (usedStorage >= storageCap && existing.length > 0) return false;
  return true;
}

export function projectLimitMessage(plan: PlanSlug): string {
  const limits = planLimits[plan];
  const storageGb = Math.round(planStorageBytes[plan] / (1024 * 1024 * 1024));
  return `Project limit reached (${limits.projects} vaults or ${storageGb} GB storage on ${planLabels[plan]}) — upgrade or remove a vault before linking Rhino`;
}
