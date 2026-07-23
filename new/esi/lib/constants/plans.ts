/**
 * Plan limits. Single source of truth for API and UI.
 * Individual: Pro / Pro Beta (beta) / Pro+ (pro_plus) / Plus.
 */

import { individualPlans } from "@/lib/pricing/individual-plans";
import type { PlanSlug } from "@/types/user";

const pro = individualPlans.pro;
const proBeta = individualPlans["pro-beta"];
const proPlus = individualPlans["pro-plus"];
const plus = individualPlans.plus;

export const planLimits: Record<
  PlanSlug,
  {
    projects: number;
    statesPerProject: number;
    maxFileSizeBytes: number;
    /** Max rows in project_collaborators (excludes owner). Mist Phase 1. */
    maxCollaborators: number;
  }
> = {
  free: {
    projects: 5,
    statesPerProject: 5,
    maxFileSizeBytes: 75 * 1024 * 1024,
    maxCollaborators: 0,
  },
  pro: {
    projects: pro.vaults,
    statesPerProject: pro.statesPerProject,
    maxFileSizeBytes: pro.maxFileSizeBytes,
    maxCollaborators: pro.maxCollaborators,
  },
  /** Pro Beta (invite). */
  beta: {
    projects: proBeta.vaults,
    statesPerProject: proBeta.statesPerProject,
    maxFileSizeBytes: proBeta.maxFileSizeBytes,
    maxCollaborators: proBeta.maxCollaborators,
  },
  pro_plus: {
    projects: proPlus.vaults,
    statesPerProject: proPlus.statesPerProject,
    maxFileSizeBytes: proPlus.maxFileSizeBytes,
    maxCollaborators: proPlus.maxCollaborators,
  },
  plus: {
    projects: plus.vaults,
    statesPerProject: plus.statesPerProject,
    maxFileSizeBytes: plus.maxFileSizeBytes,
    maxCollaborators: plus.maxCollaborators,
  },
  /** Admin / staff: no vault or collaborator seat cap (isUnlimitedPlan / isUnlimitedCollaborators). */
  staff: {
    projects: Number.MAX_SAFE_INTEGER,
    statesPerProject: 1000,
    maxFileSizeBytes: 2 * 1024 * 1024 * 1024,
    maxCollaborators: Number.MAX_SAFE_INTEGER,
  },
};

/** Max simultaneous live mutators per document session (ADR-014). */
export const MIST_LIVE_MUTATORS_MAX = 2;

export const planPrices: Record<PlanSlug, string> = {
  free: "$0",
  pro: `$${pro.monthlyUsd}`,
  beta: `$${proBeta.monthlyUsd}`,
  pro_plus: `$${proPlus.monthlyUsd}`,
  plus: `$${plus.monthlyUsd}`,
  staff: "Included",
};

export const planLabels: Record<PlanSlug, string> = {
  free: "Free",
  pro: "Pro",
  beta: "Pro Beta",
  pro_plus: "Pro+",
  plus: "Plus",
  staff: "Staff",
};

/** Short create-vault hint for the account's effective plan. */
export function vaultPlanLimitHint(plan: PlanSlug): string {
  if (plan === "staff") {
    return "Staff / admin: no vault limit on this account.";
  }
  const n = planLimits[plan].projects;
  return `${planLabels[plan]} plan: up to ${n} vaults.`;
}

/** Total storage quota per account (bytes) for desktop/web usage meter. */
export const planStorageBytes: Record<PlanSlug, number> = {
  free: 5 * 1024 * 1024 * 1024, // 5 GB
  pro: pro.storageBytes,
  beta: proBeta.storageBytes,
  pro_plus: proPlus.storageBytes,
  plus: plus.storageBytes,
  staff: 1024 * 1024 * 1024 * 1024, // 1 TB (storage still metered; vault count unlimited)
};
