/**
 * Dashboard model usage. Units are Lands / Suggests / Explores (not tokens).
 * Metering of actual consumption is still thin; caps come from the plan.
 */

import { usageCapsForPlan } from "@/lib/billing/plan-model-access";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import type { PlanSlug } from "@/types/user";
import type { OooModelUsageLimit } from "@/lib/ooo/host-models";

export type ModelUsageRow = {
  id: string;
  label: string;
  status: "live" | "soon";
  hint: string;
};

export type DashboardUsageSnapshot = {
  plan: PlanSlug;
  planLabel: string;
  caps: OooModelUsageLimit | null;
  /** Actual meter counts when we have them; null = not metered yet. */
  used: {
    lands: number | null;
    suggests: number | null;
    explores: number | null;
  };
  models: ModelUsageRow[];
};

const LIVE_MODELS_TRYESI: ModelUsageRow[] = [
  { id: "echo", label: "Echo", status: "live", hint: "Seals, Capture, Land" },
];

const SOON_MODELS: ModelUsageRow[] = [
  { id: "orwd", label: "Orwrd", status: "soon", hint: "Coming soon" },
  { id: "mist", label: "Mist", status: "soon", hint: "Coming soon" },
  { id: "inum", label: "Inum", status: "soon", hint: "Coming soon" },
];

function planLabel(plan: PlanSlug): string {
  if (plan === "staff") return "Staff";
  if (plan === "beta") return "Pro Beta";
  if (plan === "pro_plus") return "Pro+";
  if (plan === "plus") return "Plus";
  if (plan === "pro") return "Pro";
  return "Free";
}

export async function buildDashboardUsageSnapshot(params: {
  userId: string;
  email: string | null | undefined;
  extraModels?: boolean;
}): Promise<DashboardUsageSnapshot> {
  const plan = await resolvePlanForUser(params.userId, params.email ?? null);
  const caps = usageCapsForPlan(plan);
  const models = params.extraModels
    ? [
        ...LIVE_MODELS_TRYESI,
        ...SOON_MODELS.map((m) => ({ ...m, status: "live" as const, hint: m.id === "orwd" ? "Forward suggest" : m.id === "mist" ? "Shared canvas" : "Multi-CAD" })),
      ]
    : [...LIVE_MODELS_TRYESI, ...SOON_MODELS];

  return {
    plan,
    planLabel: planLabel(plan),
    caps,
    used: { lands: null, suggests: null, explores: null },
    models,
  };
}

export function usageBarPercent(used: number | null, limit: number | null | undefined): number | null {
  if (used == null || limit == null || limit <= 0) return null;
  return Math.min(100, Math.round((used / limit) * 1000) / 10);
}
