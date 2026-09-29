/**
 * Individual paid plans: Pro, Pro Beta, Pro+, Plus.
 * List prices are flat (no service fee, no processing gross-up).
 */

export type IndividualPlanId = "pro" | "pro-beta" | "pro-plus" | "plus";

export type IndividualModelAccess = "gos_only" | "all_models";

export type IndividualUsageCaps = {
  monthly_suggest_calls: number;
  monthly_land_count: number;
  monthly_explore_creates: number;
};

export type IndividualPlanDef = {
  id: IndividualPlanId;
  /** Stripe / checkout product key (metadata.esi_product). */
  stripeProductKey: string;
  label: string;
  monthlyUsd: number;
  /** Invite required before payment. */
  inviteRequired: boolean;
  /** Invite cohort that unlocks this SKU. */
  inviteCohort: string | null;
  /** Code prefix shown in checkout (ESI / PRO / PLUS). */
  invitePrefix: string | null;
  modelAccess: IndividualModelAccess;
  usageCaps: IndividualUsageCaps | null;
  vaults: number;
  statesPerProject: number;
  maxFileSizeBytes: number;
  maxCollaborators: number;
  storageBytes: number;
  checkoutDescription: string;
};

const MB = 1024 * 1024;
const GB = 1024 * MB;
const TB = 1024 * GB;

/** Flat monthly list prices (charged exactly; no add-on fees). */
export const PRO_MONTHLY_USD = 22.99;
export const PRO_BETA_MONTHLY_USD = 33.99;
export const PRO_PLUS_MONTHLY_USD = 66.99;
export const PLUS_MONTHLY_USD = 200.99;

/**
 * Allowance steps on the beta ladder. Ultra (20x) keeps the previous Plus caps.
 * Pro is 2x and Pro Plus is 5x of that same base.
 */
export const USAGE_MULTIPLE = {
  pro: 2,
  "pro-plus": 5,
  plus: 20,
} as const;

const USAGE_BASE = {
  monthly_suggest_calls: 750,
  monthly_land_count: 2500,
  monthly_explore_creates: 125,
} as const;

export function usageCapsAtMultiple(multiple: number): IndividualUsageCaps {
  return {
    monthly_suggest_calls: USAGE_BASE.monthly_suggest_calls * multiple,
    monthly_land_count: USAGE_BASE.monthly_land_count * multiple,
    monthly_explore_creates: USAGE_BASE.monthly_explore_creates * multiple,
  };
}

export const INDIVIDUAL_INVITE_COHORTS = {
  "pro-beta": "pro-beta",
  "pro-plus": "pro-plus",
  plus: "plus",
} as const;

export const individualPlans: Record<IndividualPlanId, IndividualPlanDef> = {
  pro: {
    id: "pro",
    stripeProductKey: "pro",
    label: "Pro",
    monthlyUsd: PRO_MONTHLY_USD,
    inviteRequired: false,
    inviteCohort: null,
    invitePrefix: null,
    modelAccess: "gos_only",
    usageCaps: null,
    vaults: 50,
    statesPerProject: 500,
    maxFileSizeBytes: 500 * MB,
    maxCollaborators: 0,
    storageBytes: 100 * GB,
    checkoutDescription: "2x. Billed monthly.",
  },
  "pro-beta": {
    id: "pro-beta",
    stripeProductKey: "pro_beta",
    label: "Pro Beta",
    monthlyUsd: PRO_BETA_MONTHLY_USD,
    inviteRequired: true,
    inviteCohort: INDIVIDUAL_INVITE_COHORTS["pro-beta"],
    invitePrefix: "ESI",
    modelAccess: "all_models",
    usageCaps: usageCapsAtMultiple(USAGE_MULTIPLE.pro),
    vaults: 100,
    statesPerProject: 1000,
    maxFileSizeBytes: 2 * GB,
    maxCollaborators: 100,
    storageBytes: 500 * GB,
    checkoutDescription: "2x. Invite only. Billed monthly.",
  },
  "pro-plus": {
    id: "pro-plus",
    stripeProductKey: "pro_plus",
    label: "Pro Plus",
    monthlyUsd: PRO_PLUS_MONTHLY_USD,
    inviteRequired: true,
    inviteCohort: INDIVIDUAL_INVITE_COHORTS["pro-plus"],
    invitePrefix: "PRO",
    modelAccess: "all_models",
    usageCaps: usageCapsAtMultiple(USAGE_MULTIPLE["pro-plus"]),
    vaults: 250,
    statesPerProject: 1000,
    maxFileSizeBytes: 2 * GB,
    maxCollaborators: 5,
    storageBytes: 2 * TB,
    checkoutDescription: "5x. Invite only. Billed monthly.",
  },
  plus: {
    id: "plus",
    stripeProductKey: "plus",
    label: "Ultra",
    monthlyUsd: PLUS_MONTHLY_USD,
    inviteRequired: true,
    inviteCohort: INDIVIDUAL_INVITE_COHORTS.plus,
    invitePrefix: "PLUS",
    modelAccess: "all_models",
    usageCaps: usageCapsAtMultiple(USAGE_MULTIPLE.plus),
    vaults: 1000,
    statesPerProject: 2000,
    maxFileSizeBytes: 5 * GB,
    maxCollaborators: 15,
    storageBytes: 10 * TB,
    checkoutDescription: "20x. Invite only. Billed monthly.",
  },
};

export function isIndividualPlanId(raw: string | null | undefined): raw is IndividualPlanId {
  return raw === "pro" || raw === "pro-beta" || raw === "pro-plus" || raw === "plus";
}

export function getIndividualPlan(id: IndividualPlanId): IndividualPlanDef {
  return individualPlans[id];
}

/** Map Stripe metadata.product / esi_product onto an IndividualPlanId. */
export function individualPlanFromStripeProduct(
  raw: string | null | undefined
): IndividualPlanId | null {
  const key = (raw ?? "").trim().toLowerCase();
  if (!key) return null;
  if (key === "pro" || key === "gos" || key === "gos_core") return "pro";
  if (key === "pro_beta" || key === "pro-beta" || key === "beta" || key === "beta_test") {
    return "pro-beta";
  }
  if (key === "pro_plus" || key === "pro-plus" || key === "pro+") return "pro-plus";
  if (key === "plus") return "plus";
  return null;
}
