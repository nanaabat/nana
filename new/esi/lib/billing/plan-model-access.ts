/**
 * Model access + usage caps derived from effective PlanSlug / Stripe product.
 */
import { individualPlans, usageCapsAtMultiple } from "@/lib/pricing/individual-plans";
import { getTeamsPlan, modelsForTeamsStripeProduct, teamsPlanFromStripeProduct } from "@/lib/pricing/teams-plans";
import type { OooModelUsageLimit } from "@/lib/ooo/host-models";
import type { OooProductSku } from "@/lib/ooo/product-capabilities";
import type { PlanSlug } from "@/types/user";

export function planHasAllModels(plan: PlanSlug): boolean {
  if (plan === "staff") return true;
  if (plan === "free" || plan === "pro") return false;
  return true;
}

/**
 * Resolve entitled product SKUs for a user session.
 * Teams Core → Echo + Mist; Teams Beta Core / Premium → full set.
 */
export function entitledProductsForSubscription(
  plan: PlanSlug,
  stripeProduct: string | null | undefined,
  allFromEntitlements: readonly OooProductSku[]
): OooProductSku[] {
  if (plan === "staff") return [...allFromEntitlements];
  const teamsModels = modelsForTeamsStripeProduct(stripeProduct);
  if (teamsModels) return [...teamsModels];
  if (!planHasAllModels(plan)) return [];
  return [...allFromEntitlements];
}

/** Installer SKUs. Pro Beta and other model plans always include Echo so the file can be served. */
export function doodInstallerProducts(
  plan: PlanSlug,
  stripeProduct: string | null | undefined,
  allFromEntitlements: readonly OooProductSku[],
): OooProductSku[] {
  const entitled = entitledProductsForSubscription(plan, stripeProduct, allFromEntitlements);
  if (entitled.length > 0) return entitled;
  if (plan === "beta" || plan === "plus" || plan === "pro_plus" || plan === "staff") {
    return ["echo"];
  }
  return [];
}

export function usageCapsForPlan(plan: PlanSlug): OooModelUsageLimit | null {
  if (plan === "staff") {
    return {
      monthly_suggest_calls: null,
      monthly_land_count: null,
      monthly_explore_creates: null,
      max_concurrent_products: null,
      note: "Staff: no commercial model caps.",
    };
  }
  if (plan === "free") return null;

  const caps =
    plan === "pro" || plan === "beta"
      ? individualPlans["pro-beta"].usageCaps
      : plan === "pro_plus"
        ? individualPlans["pro-plus"].usageCaps
        : individualPlans.plus.usageCaps;

  if (!caps) return null;
  return {
    monthly_suggest_calls: caps.monthly_suggest_calls,
    monthly_land_count: caps.monthly_land_count,
    monthly_explore_creates: caps.monthly_explore_creates,
    max_concurrent_products: null,
    note: `${plan} model usage caps.`,
  };
}

/** Scale All / Trio defaults to the plan's All-model caps. */
export function scaleUsageLimitForPlan(
  plan: PlanSlug,
  base: OooModelUsageLimit | null,
  product?: string | null,
): OooModelUsageLimit | null {
  if (!base) return null;
  const teamId = teamsPlanFromStripeProduct(product);
  const teamPlan = teamId ? getTeamsPlan(teamId) : null;
  const teamCaps = teamPlan ? usageCapsAtMultiple(teamPlan.usageMultiple) : null;
  const caps = teamPlan && teamCaps
    ? {
        monthly_suggest_calls: teamCaps.monthly_suggest_calls,
        monthly_land_count: teamCaps.monthly_land_count,
        monthly_explore_creates: teamCaps.monthly_explore_creates,
        max_concurrent_products: null,
        note: `${teamPlan.label} ${teamPlan.usageMultiple}x.`,
      }
    : usageCapsForPlan(plan);
  if (!caps) return base;
  if (caps.monthly_suggest_calls == null) {
    return {
      ...base,
      monthly_suggest_calls: null,
      monthly_land_count: null,
      monthly_explore_creates: null,
      note: caps.note,
    };
  }
  return {
    ...base,
    monthly_suggest_calls: caps.monthly_suggest_calls,
    monthly_land_count: caps.monthly_land_count,
    monthly_explore_creates: caps.monthly_explore_creates,
    note: caps.note,
  };
}
