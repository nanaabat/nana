/**
 * Plan limits. Single source of truth for API and UI.
 * See product spec: Free, Plus ($33.33), Pro ($111.11).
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
  /** Paid beta: invite up to 5 teammates per vault (Mist ADR-013). */
  beta: {
    projects: 1000,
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
};

export const planLabels: Record<PlanSlug, string> = {
  free: "Free",
  plus: "Plus",
  pro: "Pro",
  /** API slug for staff/admin and paid beta entitlements. */
  beta: "Pro · Beta",
};

/** Short create-vault hint for the account's effective plan. */
export function vaultPlanLimitHint(plan: PlanSlug): string {
  if (plan === "beta") {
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
};
