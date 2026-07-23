/**
 * Client-safe plan gates (no DB / admin imports).
 * Server resolution of the slug lives in resolve-plan.ts.
 */

import { planLimits, planLabels, planStorageBytes } from "@/lib/constants/plans";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta } from "@/types/project";

export function totalProjectStorage(projects: ProjectWithMeta[]): number {
  return projects.reduce((sum, p) => sum + (p.storage_bytes ?? 0), 0);
}

/** Admin / staff only: no vault or storage gate. Beta is capped (vault count via planLimits). */
export function isUnlimitedPlan(plan: PlanSlug): boolean {
  return plan === "staff";
}

/** Hard rule: Staff can invite unlimited people to a vault. */
export function isUnlimitedCollaborators(plan: PlanSlug): boolean {
  return plan === "staff";
}

/** True when active collaborators + pending invites already hit the plan seat cap. */
export function hasReachedCollaboratorCap(plan: PlanSlug, seatCount: number): boolean {
  if (isUnlimitedCollaborators(plan)) return false;
  const max = planLimits[plan].maxCollaborators;
  if (max <= 0) return true;
  return seatCount >= max;
}

/** Gate new vault creation by plan project cap and account storage quota. */
export function canAddProject(plan: PlanSlug, existing: ProjectWithMeta[]): boolean {
  if (isUnlimitedPlan(plan)) return true;
  const limits = planLimits[plan];
  const storageCap = planStorageBytes[plan];
  const usedStorage = totalProjectStorage(existing);

  if (existing.length >= limits.projects) return false;
  if (usedStorage >= storageCap && existing.length > 0) return false;
  return true;
}

export function projectLimitMessage(plan: PlanSlug): string {
  if (isUnlimitedPlan(plan)) {
    return "This account has no vault limit. If linking failed, check sign-in or try again.";
  }
  const limits = planLimits[plan];
  const storageGb = Math.round(planStorageBytes[plan] / (1024 * 1024 * 1024));
  return `Project limit reached (${limits.projects} vaults or ${storageGb} GB storage on ${planLabels[plan]}) upgrade or remove a vault before linking Rhino`;
}

/** Vault collaborators + vault team chat (Free / Pro GOS-only have 0 seats). */
export function canUseVaultCollaboration(plan: PlanSlug): boolean {
  if (isUnlimitedCollaborators(plan)) return true;
  return planLimits[plan].maxCollaborators > 0;
}

export function vaultCollaborationLimitMessage(plan: PlanSlug): string {
  if (isUnlimitedCollaborators(plan)) {
    return "Staff plan: unlimited vault collaborators and team chat.";
  }
  if (canUseVaultCollaboration(plan)) {
    const max = planLimits[plan].maxCollaborators;
    return `${planLabels[plan]} includes up to ${max} vault collaborators and team chat.`;
  }
  return "Your plan does not include vault collaborators or team chat. Upgrade to invite teammates.";
}
