/**
 * Mnem (Memory Engine Unit) monthly allowances by plan.
 * UI brand: Mnems. Internal short: MN.
 */

import type { PlanSlug } from "@/types/user";

export type MnemAllowance = {
  echoIncluded: number | null;
  orwdIncluded: number | null;
  unlimited: boolean;
  recordsUsage: true;
  note: string;
};

export const INDIVIDUAL_PLAN_PRICE_USD = {
  pro: 11.77,
  plus: 33.99,
  ultra: 77.11,
  paidBeta: 33.99,
} as const;

/** v1: 1 successful materialize / suggest / branch = 1 Mnem (tune later with pool bytes). */
export const MNEMS_PER_MATERIALIZE = 1;
export const MNEMS_PER_SUGGEST = 1;
export const MNEMS_PER_BRANCH = 1;

export function mnemAllowanceForPlan(plan: PlanSlug): MnemAllowance {
  if (plan === "staff") {
    return {
      echoIncluded: null,
      orwdIncluded: null,
      unlimited: true,
      recordsUsage: true,
      note: "Staff: unlimited Mnems. Usage still recorded.",
    };
  }
  if (plan === "free") {
    return {
      echoIncluded: 200,
      orwdIncluded: 50,
      unlimited: false,
      recordsUsage: true,
      note: "Free Mnems for the month. Still recorded after included runs out.",
    };
  }
  if (plan === "pro") {
    return {
      echoIncluded: 2_000,
      orwdIncluded: 200,
      unlimited: false,
      recordsUsage: true,
      note: "Pro included Mnems.",
    };
  }
  if (plan === "beta" || plan === "plus") {
    return {
      echoIncluded: 8_000,
      orwdIncluded: 1_000,
      unlimited: false,
      recordsUsage: true,
      note: plan === "beta" ? "Paid beta included Mnems." : "Plus included Mnems.",
    };
  }
  return {
    echoIncluded: 25_000,
    orwdIncluded: 5_000,
    unlimited: false,
    recordsUsage: true,
    note: "Ultra included Mnems.",
  };
}

export function planDisplayLabel(plan: PlanSlug): string {
  if (plan === "staff") return "Staff";
  if (plan === "beta") return "Paid beta";
  if (plan === "pro_plus") return "Ultra";
  if (plan === "plus") return "Plus";
  if (plan === "pro") return "Pro";
  return "Free";
}

export function planListPriceUsd(plan: PlanSlug): number | null {
  if (plan === "pro") return INDIVIDUAL_PLAN_PRICE_USD.pro;
  if (plan === "plus") return INDIVIDUAL_PLAN_PRICE_USD.plus;
  if (plan === "beta") return INDIVIDUAL_PLAN_PRICE_USD.paidBeta;
  if (plan === "pro_plus") return INDIVIDUAL_PLAN_PRICE_USD.ultra;
  if (plan === "free") return 0;
  return null;
}

export type MnemUpgradeTarget = {
  plan: "pro" | "plus" | "pro_plus";
  label: string;
  priceUsd: number;
  href: string;
};

export function nextMnemUpgrade(plan: PlanSlug): MnemUpgradeTarget | null {
  if (plan === "free") {
    return { plan: "pro", label: "Pro", priceUsd: INDIVIDUAL_PLAN_PRICE_USD.pro, href: "/account/plan" };
  }
  if (plan === "pro") {
    return { plan: "plus", label: "Plus", priceUsd: INDIVIDUAL_PLAN_PRICE_USD.plus, href: "/account/plan" };
  }
  if (plan === "beta" || plan === "plus") {
    return {
      plan: "pro_plus",
      label: "Ultra",
      priceUsd: INDIVIDUAL_PLAN_PRICE_USD.ultra,
      href: "/account/plan",
    };
  }
  return null;
}

export function formatMnems(n: number): string {
  if (n >= 10_000) {
    const k = Math.round((n / 1000) * 10) / 10;
    return `${k}k`;
  }
  return n.toLocaleString("en-US");
}

export function mnemBarPercent(used: number, included: number | null | undefined): number {
  if (included == null || included <= 0) return 0;
  return Math.min(100, Math.round((used / included) * 1000) / 10);
}

export function isFreeFinishMnems(
  used: number,
  included: number | null,
  unlimited: boolean
): boolean {
  if (unlimited || included == null) return false;
  return used >= included;
}
