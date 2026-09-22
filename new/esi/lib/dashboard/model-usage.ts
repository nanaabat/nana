/**
 * Dashboard Mnem usage snapshot (real burns from esi_mnem_burns).
 * Server-only: do not import from client components.
 */

import {
  formatMnems,
  isFreeFinishMnems,
  mnemAllowanceForPlan,
  mnemBarPercent,
  nextMnemUpgrade,
  planDisplayLabel,
  planListPriceUsd,
} from "@/lib/billing/mnem-allowance";
import { resolvePlanForUser } from "@/lib/billing/resolve-plan";
import {
  listMnemBurnDaysForUser,
  sumMnemBurnsForUser,
} from "@/lib/db/mnem-burns";
import type { PlanSlug } from "@/types/user";
import type {
  DashboardMnemSnapshot,
  DashboardUsageSnapshot,
  ModelUsageRow,
} from "@/lib/dashboard/model-usage-types";

export type {
  DashboardMnemSnapshot,
  DashboardUsageSnapshot,
  ModelUsageRow,
} from "@/lib/dashboard/model-usage-types";

const LIVE_MODELS: ModelUsageRow[] = [
  { id: "echo", label: "Echo", status: "live", hint: "Echo Mnems (exact materialize)" },
];

const SOON_MODELS: ModelUsageRow[] = [
  { id: "orwd", label: "Orwrd", status: "soon", hint: "Orwrd Mnems (suggest, branch)" },
  { id: "mist", label: "Mist", status: "soon", hint: "Included with seat" },
  { id: "inum", label: "Inum", status: "soon", hint: "Included with seat" },
];

function periodStartIso(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

async function buildMnemSnapshot(userId: string, plan: PlanSlug): Promise<DashboardMnemSnapshot> {
  const allowance = mnemAllowanceForPlan(plan);
  const since = periodStartIso();
  const yearAgo = new Date();
  yearAgo.setUTCFullYear(yearAgo.getUTCFullYear() - 1);

  const [totals, burnDays] = await Promise.all([
    sumMnemBurnsForUser(userId, since),
    listMnemBurnDaysForUser(userId, { sinceIso: yearAgo.toISOString() }),
  ]);

  const totalIncluded =
    allowance.echoIncluded == null || allowance.orwdIncluded == null
      ? null
      : allowance.echoIncluded + allowance.orwdIncluded;

  const freeFinishActive =
    isFreeFinishMnems(totals.echoUsed, allowance.echoIncluded, allowance.unlimited) ||
    isFreeFinishMnems(totals.orwdUsed, allowance.orwdIncluded, allowance.unlimited);

  return {
    echoUsed: totals.echoUsed,
    orwdUsed: totals.orwdUsed,
    totalUsed: totals.totalUsed,
    echoIncluded: allowance.echoIncluded,
    orwdIncluded: allowance.orwdIncluded,
    totalIncluded,
    onDemandUsed: 0,
    onDemandEnabled: false,
    unlimited: allowance.unlimited,
    recordsUsage: true,
    freeFinishActive,
    burnDays,
  };
}

export async function buildDashboardUsageSnapshot(params: {
  userId: string;
  email: string | null | undefined;
  extraModels?: boolean;
}): Promise<DashboardUsageSnapshot> {
  const plan = await resolvePlanForUser(params.userId, params.email ?? null);
  const models = params.extraModels
    ? [
        ...LIVE_MODELS,
        ...SOON_MODELS.map((m) => ({
          ...m,
          status: "live" as const,
          hint:
            m.id === "orwd"
              ? "Orwrd Mnems (suggest, branch)"
              : m.id === "mist"
                ? "Shared canvas"
                : "Multi-CAD",
        })),
      ]
    : [...LIVE_MODELS, ...SOON_MODELS];

  return {
    plan,
    planLabel: planDisplayLabel(plan),
    planPriceUsd: planListPriceUsd(plan),
    upgrade: nextMnemUpgrade(plan),
    mnems: await buildMnemSnapshot(params.userId, plan),
    models,
  };
}

export function demoDashboardUsageSnapshot(extraModels: boolean): DashboardUsageSnapshot {
  const plan: PlanSlug = "free";
  const allowance = mnemAllowanceForPlan(plan);
  return {
    plan,
    planLabel: planDisplayLabel(plan),
    planPriceUsd: planListPriceUsd(plan),
    upgrade: nextMnemUpgrade(plan),
    mnems: {
      echoUsed: 0,
      orwdUsed: 0,
      totalUsed: 0,
      echoIncluded: allowance.echoIncluded,
      orwdIncluded: allowance.orwdIncluded,
      totalIncluded:
        allowance.echoIncluded != null && allowance.orwdIncluded != null
          ? allowance.echoIncluded + allowance.orwdIncluded
          : null,
      onDemandUsed: 0,
      onDemandEnabled: false,
      unlimited: false,
      recordsUsage: true,
      freeFinishActive: false,
      burnDays: [],
    },
    models: [
      ...LIVE_MODELS,
      ...(extraModels
        ? SOON_MODELS.map((m) => ({ ...m, status: "live" as const }))
        : SOON_MODELS),
    ],
  };
}

export { formatMnems, mnemBarPercent };
