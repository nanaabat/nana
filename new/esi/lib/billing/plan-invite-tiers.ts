/**
 * Invite-gated Individual tiers: Pro Beta, Pro+, Plus.
 * Used by Admin send-plan-invite and checkout cohort checks.
 */
import {
  getIndividualPlan,
  type IndividualPlanId,
} from "@/lib/pricing/individual-plans";
import { INDIVIDUAL_INVITE_COHORT_ALIASES } from "@/lib/db/invite-codes";

export type PlanInviteTierId = "pro-beta" | "pro-plus" | "plus";

export type PlanInviteTierDef = {
  id: PlanInviteTierId;
  label: string;
  /** Primary cohort_id in invite_codes. */
  cohortId: string;
  /** Alternate cohorts accepted when allocating (fallback order). */
  cohortFallbacks: readonly string[];
  prefix: "ESI" | "PRO" | "PLUS";
  product: IndividualPlanId;
  monthlyUsd: number;
};

export const PLAN_INVITE_TIERS: Record<PlanInviteTierId, PlanInviteTierDef> = {
  "pro-beta": {
    id: "pro-beta",
    label: "Pro Beta",
    cohortId: "pro-beta",
    cohortFallbacks: INDIVIDUAL_INVITE_COHORT_ALIASES["pro-beta"],
    prefix: "ESI",
    product: "pro-beta",
    monthlyUsd: getIndividualPlan("pro-beta").monthlyUsd,
  },
  "pro-plus": {
    id: "pro-plus",
    label: "Pro+",
    cohortId: "pro-plus",
    cohortFallbacks: INDIVIDUAL_INVITE_COHORT_ALIASES["pro-plus"],
    prefix: "PRO",
    product: "pro-plus",
    monthlyUsd: getIndividualPlan("pro-plus").monthlyUsd,
  },
  plus: {
    id: "plus",
    label: "Plus",
    cohortId: "plus",
    cohortFallbacks: INDIVIDUAL_INVITE_COHORT_ALIASES.plus,
    prefix: "PLUS",
    product: "plus",
    monthlyUsd: getIndividualPlan("plus").monthlyUsd,
  },
};

export const PLAN_INVITE_TIER_IDS = Object.keys(PLAN_INVITE_TIERS) as PlanInviteTierId[];

export function isPlanInviteTierId(raw: string | null | undefined): raw is PlanInviteTierId {
  return raw === "pro-beta" || raw === "pro-plus" || raw === "plus";
}

export function getPlanInviteTier(id: PlanInviteTierId): PlanInviteTierDef {
  return PLAN_INVITE_TIERS[id];
}
