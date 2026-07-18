/**
 * Plan limits. Single source of truth for API and UI.
 * See product spec: Free, Plus ($33.33), Pro ($111.11).
 * Beta / GOS: 200 vaults. Staff / admin: unlimited.
 * Mist collaborator caps: new/esi/docs/mist-beta-entitlements.md
 */

import type { PlanSlug } from "@/types/user";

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
  plus: {
    projects: 3,
    statesPerProject: 60,
    maxFileSizeBytes: 500 * 1024 * 1024,
    maxCollaborators: 2,
  },
  pro: {
    projects: 10,
    statesPerProject: 1000,
    maxFileSizeBytes: 2 * 1024 * 1024 * 1024,
    maxCollaborators: 5,
  },
  /** Paid beta / GOS: 200 vaults (Mist ADR-013 collaborators still apply). */
  beta: {
    projects: 200,
    statesPerProject: 1000,
    maxFileSizeBytes: 2 * 1024 * 1024 * 1024,
    maxCollaborators: 5,
  },
  /** Admin / staff: no vault cap (enforced via isUnlimitedPlan). */
  staff: {
    projects: Number.MAX_SAFE_INTEGER,
    statesPerProject: 1000,
    maxFileSizeBytes: 2 * 1024 * 1024 * 1024,
    maxCollaborators: 5,
  },
};

/** Max simultaneous live mutators per document session (ADR-014). */
export const MIST_LIVE_MUTATORS_MAX = 2;

export const planPrices: Record<PlanSlug, string> = {
  free: "$0",
  plus: "$33.33",
  pro: "$111.11",
  beta: "$111.11",
  staff: "Included",
};

export const planLabels: Record<PlanSlug, string> = {
  free: "Free",
  plus: "Plus",
  pro: "Pro",
  beta: "Beta",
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
  plus: 100 * 1024 * 1024 * 1024, // 100 GB
  pro: 1024 * 1024 * 1024 * 1024, // 1 TB
  beta: 1024 * 1024 * 1024 * 1024, // 1 TB
  staff: 1024 * 1024 * 1024 * 1024, // 1 TB (storage still metered; vault count unlimited)
};
