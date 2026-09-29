/**
 * Client-safe dashboard usage types (no server DB imports).
 */

import type { OnDemandLimit } from "@/lib/billing/on-demand-spend";
import type { MnemUpgradeTarget } from "@/lib/billing/mnem-allowance";
import type { PlanSlug } from "@/types/user";

export type ModelUsageRow = {
  id: string;
  label: string;
  status: "live" | "soon";
  hint: string;
};

export type DashboardMnemSnapshot = {
  echoUsed: number;
  orwdUsed: number;
  totalUsed: number;
  echoIncluded: number | null;
  orwdIncluded: number | null;
  totalIncluded: number | null;
  onDemandUsed: number;
  onDemandEnabled: boolean;
  /** Stored monthly cap: disabled, a dollar amount, or unlimited. */
  onDemandLimit: OnDemandLimit;
  unlimited: boolean;
  recordsUsage: true;
  freeFinishActive: boolean;
  burnDays: { date: string; echo: number; orwd: number; count: number }[];
};

export type DashboardUsageSnapshot = {
  plan: PlanSlug;
  planLabel: string;
  planPriceUsd: number | null;
  upgrade: MnemUpgradeTarget | null;
  mnems: DashboardMnemSnapshot;
  models: ModelUsageRow[];
};
