/**
 * Teams paid plans: Core, Beta Core, Premium.
 * All invite-gated; no code → waitlist.
 */
import { env } from "@/config/env";
import {
  applyPriceBuffer,
  grossUpForStripeFee,
  resolveBufferPercent,
  subtotalForCycle,
} from "@/lib/billing/checkout-estimate";
import type { OooProductSku } from "@/lib/ooo/product-capabilities";

export type TeamsCheckoutCharge = {
  subtotalUsd: number;
  processingFeeUsd: number;
  chargeableUsd: number;
  unitAmount: number;
  quantity: number;
};

export type TeamsPlanId =
  | "teams-core"
  | "teams-beta-core"
  | "teams-premium"
  | "teams-premium-pack5";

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
  /** Allowance step: Core 2x, Core Pro 5x, Core Plus 20x. */
  usageMultiple: 2 | 5 | 20;
  /** Fixed seat count on Stripe subscription (default 1). */
  checkoutSeatQuantity?: number;
  /** Charge list subtotal exactly (no service fee / Stripe gross-up). */
  flatCheckout?: boolean;
};

export const TEAMS_CORE_MONTHLY_USD = 39.99;
export const TEAMS_BETA_CORE_MONTHLY_USD = 49.99;
export const TEAMS_PREMIUM_MONTHLY_USD = 89.99;

/** Discounted Core Plus onboarding: 5 seats × $60 = $300/mo (same entitlements as teams-premium). */
export const TEAMS_PREMIUM_PACK5_SEATS = 5;
export const TEAMS_PREMIUM_PACK5_PER_SEAT_USD = 60;
export const TEAMS_PREMIUM_PACK5_MONTHLY_USD =
  TEAMS_PREMIUM_PACK5_SEATS * TEAMS_PREMIUM_PACK5_PER_SEAT_USD;

export const TEAMS_INVITE_COHORTS = {
  "teams-core": "teams-core",
  "teams-beta-core": "teams-beta-core",
  "teams-premium": "teams-premium",
  "teams-premium-pack5": "teams-premium-pack5",
} as const;

const FULL_MODELS: readonly OooProductSku[] = ["echo", "orwd", "mist", "inum", "trace"];
const ECHO_MIST: readonly OooProductSku[] = ["echo", "mist"];

export const teamsPlans: Record<TeamsPlanId, TeamsPlanDef> = {
  "teams-core": {
    id: "teams-core",
    stripeProductKey: "teams_core",
    label: "Core",
    monthlyUsd: TEAMS_CORE_MONTHLY_USD,
    inviteRequired: true,
    inviteCohort: TEAMS_INVITE_COHORTS["teams-core"],
    invitePrefix: "TCORE",
    modelAccess: "echo_mist",
    models: ECHO_MIST,
    checkoutDescription: "2x. Invite only. Billed monthly per user.",
    successPath: "/account/plan?checkout=success&product=teams-core",
    usageMultiple: 2,
  },
  "teams-beta-core": {
    id: "teams-beta-core",
    stripeProductKey: "teams_beta_core",
    label: "Core Pro",
    monthlyUsd: TEAMS_BETA_CORE_MONTHLY_USD,
    inviteRequired: true,
    inviteCohort: TEAMS_INVITE_COHORTS["teams-beta-core"],
    invitePrefix: "TBETA",
    modelAccess: "full",
    models: FULL_MODELS,
    checkoutDescription: "5x. Invite only. Billed monthly per user.",
    successPath: "/account/plan?checkout=success&product=teams-beta-core",
    usageMultiple: 5,
  },
  "teams-premium": {
    id: "teams-premium",
    stripeProductKey: "teams_premium",
    label: "Core Plus",
    monthlyUsd: TEAMS_PREMIUM_MONTHLY_USD,
    inviteRequired: true,
    inviteCohort: TEAMS_INVITE_COHORTS["teams-premium"],
    invitePrefix: "TPREM",
    modelAccess: "full",
    models: FULL_MODELS,
    checkoutDescription: "20x. Invite only. Billed monthly per user.",
    successPath: "/account/plan?checkout=success&product=teams-premium",
    usageMultiple: 20,
  },
  "teams-premium-pack5": {
    id: "teams-premium-pack5",
    stripeProductKey: "teams_premium",
    label: "Core Plus · Team of 5",
    monthlyUsd: TEAMS_PREMIUM_PACK5_PER_SEAT_USD,
    inviteRequired: true,
    inviteCohort: TEAMS_INVITE_COHORTS["teams-premium-pack5"],
    invitePrefix: "TPACK",
    modelAccess: "full",
    models: FULL_MODELS,
    checkoutDescription: "Core Plus for 5 seats. $300/mo total. Invite teammates after checkout.",
    successPath: "/account/members?checkout=success&product=teams-premium-pack5",
    usageMultiple: 20,
    checkoutSeatQuantity: TEAMS_PREMIUM_PACK5_SEATS,
    flatCheckout: true,
  },
};

export function isTeamsPlanId(value: string): value is TeamsPlanId {
  return (
    value === "teams-core" ||
    value === "teams-beta-core" ||
    value === "teams-premium" ||
    value === "teams-premium-pack5"
  );
}

export function teamsCheckoutSeatQuantity(planId: TeamsPlanId): number {
  const q = getTeamsPlan(planId).checkoutSeatQuantity;
  return q != null && q > 0 ? Math.floor(q) : 1;
}

export function teamsCheckoutSubtotalUsd(planId: TeamsPlanId): number {
  const plan = getTeamsPlan(planId);
  return plan.monthlyUsd * teamsCheckoutSeatQuantity(planId);
}

/** Per-seat cents × quantity for Stripe subscription line items. */
export function teamsCheckoutCharge(planId: TeamsPlanId): TeamsCheckoutCharge {
  const plan = getTeamsPlan(planId);
  const quantity = teamsCheckoutSeatQuantity(planId);
  const subtotalUsd = plan.monthlyUsd * quantity;

  if (plan.flatCheckout) {
    const chargeableUsd = Math.round(subtotalUsd * 100) / 100;
    return {
      subtotalUsd,
      processingFeeUsd: 0,
      chargeableUsd,
      unitAmount: Math.round(plan.monthlyUsd * 100),
      quantity,
    };
  }

  const perSeatSubtotal = subtotalForCycle("monthly", plan.monthlyUsd);
  const bufferPercent = resolveBufferPercent(env.ESI_PRICE_BUFFER_PERCENT);
  const { bufferedSubtotalUsd } = applyPriceBuffer(perSeatSubtotal, bufferPercent);
  const { chargeableUsd, processingFeeUsd } = grossUpForStripeFee(bufferedSubtotalUsd);
  return {
    subtotalUsd: perSeatSubtotal * quantity,
    processingFeeUsd: processingFeeUsd * quantity,
    chargeableUsd: chargeableUsd * quantity,
    unitAmount: Math.round(chargeableUsd * 100),
    quantity,
  };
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
  "teams-premium-pack5": ["teams-premium-pack5", "teams_premium_pack5", "tpack5"],
};

/** Models for a stored Stripe / subscription product key. */
export function modelsForTeamsStripeProduct(
  product: string | null | undefined
): readonly OooProductSku[] | null {
  const planId = teamsPlanFromStripeProduct(product);
  if (!planId) return null;
  return teamsPlans[planId].models;
}
