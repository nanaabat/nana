/**
 * Teams paid plans: Core, Beta Core, Premium.
 * All invite-gated; no code → waitlist.
 */
import type { OooProductSku } from "@/lib/ooo/product-capabilities";

export type TeamsPlanId = "teams-core" | "teams-beta-core" | "teams-premium";

export type TeamsModelAccess = "echo_mist" | "full";

export type TeamsPlanDef = {
  id: TeamsPlanId;
  /** Stripe metadata.esi_product / subscription.product */
  stripeProductKey: string;
  label: string;
  monthlyUsd: number;
  inviteRequired: true;
  inviteCohort: string;
  invitePrefix: string;
  modelAccess: TeamsModelAccess;
  models: readonly OooProductSku[];
  checkoutDescription: string;
  successPath: string;
};

export const TEAMS_CORE_MONTHLY_USD = 39.99;
export const TEAMS_BETA_CORE_MONTHLY_USD = 49.99;
export const TEAMS_PREMIUM_MONTHLY_USD = 89.99;

export const TEAMS_INVITE_COHORTS = {
  "teams-core": "teams-core",
  "teams-beta-core": "teams-beta-core",
  "teams-premium": "teams-premium",
} as const;

const FULL_MODELS: readonly OooProductSku[] = ["echo", "orwd", "mist", "inum", "trace"];
const ECHO_MIST: readonly OooProductSku[] = ["echo", "mist"];

export const teamsPlans: Record<TeamsPlanId, TeamsPlanDef> = {
  "teams-core": {
    id: "teams-core",
    stripeProductKey: "teams_core",
    label: "Teams Core",
    monthlyUsd: TEAMS_CORE_MONTHLY_USD,
    inviteRequired: true,
    inviteCohort: TEAMS_INVITE_COHORTS["teams-core"],
    invitePrefix: "TCORE",
    modelAccess: "echo_mist",
    models: ECHO_MIST,
    checkoutDescription:
      "Echo + Mist for the studio. Team collaboration on shared timelines. Invite code required. Billed monthly per user.",
    successPath: "/account/plan?checkout=success&product=teams-core",
  },
  "teams-beta-core": {
    id: "teams-beta-core",
    stripeProductKey: "teams_beta_core",
    label: "Teams Beta Core",
    monthlyUsd: TEAMS_BETA_CORE_MONTHLY_USD,
    inviteRequired: true,
    inviteCohort: TEAMS_INVITE_COHORTS["teams-beta-core"],
    invitePrefix: "TBETA",
    modelAccess: "full",
    models: FULL_MODELS,
    checkoutDescription:
      "Full model set (Echo, ORWD, Mist, Inum, Trace) for studio teams. Invite code required. Billed monthly per user.",
    successPath: "/account/plan?checkout=success&product=teams-beta-core",
  },
  "teams-premium": {
    id: "teams-premium",
    stripeProductKey: "teams_premium",
    label: "Teams Premium",
    monthlyUsd: TEAMS_PREMIUM_MONTHLY_USD,
    inviteRequired: true,
    inviteCohort: TEAMS_INVITE_COHORTS["teams-premium"],
    invitePrefix: "TPREM",
    modelAccess: "full",
    models: FULL_MODELS,
    checkoutDescription:
      "Full models plus admin lane (SSO / audit planned). Invite code required. Billed monthly per user.",
    successPath: "/account/plan?checkout=success&product=teams-premium",
  },
};

export function isTeamsPlanId(value: string): value is TeamsPlanId {
  return value === "teams-core" || value === "teams-beta-core" || value === "teams-premium";
}

export function getTeamsPlan(id: TeamsPlanId): TeamsPlanDef {
  return teamsPlans[id];
}

export function teamsPlanFromStripeProduct(
  raw: string | null | undefined
): TeamsPlanId | null {
  const key = (raw ?? "").trim().toLowerCase();
  if (key === "teams_core" || key === "teams-core") return "teams-core";
  if (key === "teams_beta_core" || key === "teams-beta-core") return "teams-beta-core";
  if (key === "teams_premium" || key === "teams-premium") return "teams-premium";
  return null;
}

/** Cohort aliases that unlock each Teams SKU. */
export const TEAMS_INVITE_COHORT_ALIASES: Record<string, readonly string[]> = {
  "teams-core": ["teams-core", "teams_core", "tcore"],
  "teams-beta-core": ["teams-beta-core", "teams_beta_core", "tbeta", "teams-beta"],
  "teams-premium": ["teams-premium", "teams_premium", "tprem"],
};

/** Models for a stored Stripe / subscription product key. */
export function modelsForTeamsStripeProduct(
  product: string | null | undefined
): readonly OooProductSku[] | null {
  const planId = teamsPlanFromStripeProduct(product);
  if (!planId) return null;
  return teamsPlans[planId].models;
}
