import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export const OPS_PRODUCT_STAGES = [
  { id: "mvp", label: "MVP", category: "mvp_today" as const },
  { id: "beta", label: "Beta", category: "stage_beta" as const },
  { id: "final", label: "Final ready", category: "stage_final" as const },
] as const;

export type OpsProductStageId = (typeof OPS_PRODUCT_STAGES)[number]["id"];

export type OpsCompanyTargets = {
  id: string;
  current_stage: OpsProductStageId;
  funding_target_cents: number;
  funding_raised_cents: number;
  monthly_income_target_cents: number;
  monthly_income_current_cents: number;
  customers_target: number;
  customers_current: number;
  notes: string | null;
  updated_by: string | null;
  updated_at: string;
};

const STAGE_SET = new Set<string>(OPS_PRODUCT_STAGES.map((s) => s.id));

const DEFAULTS: OpsCompanyTargets = {
  id: "default",
  current_stage: "mvp",
  funding_target_cents: 0,
  funding_raised_cents: 0,
  monthly_income_target_cents: 0,
  monthly_income_current_cents: 0,
  customers_target: 0,
  customers_current: 0,
  notes: null,
  updated_by: null,
  updated_at: new Date(0).toISOString(),
};

function mapRow(raw: Record<string, unknown>): OpsCompanyTargets {
  const stage = String(raw.current_stage ?? "mvp");
  return {
    id: String(raw.id ?? "default"),
    current_stage: (STAGE_SET.has(stage) ? stage : "mvp") as OpsProductStageId,
    funding_target_cents: Math.max(0, Number(raw.funding_target_cents ?? 0)),
    funding_raised_cents: Math.max(0, Number(raw.funding_raised_cents ?? 0)),
    monthly_income_target_cents: Math.max(
      0,
      Number(raw.monthly_income_target_cents ?? 0),
    ),
    monthly_income_current_cents: Math.max(
      0,
      Number(raw.monthly_income_current_cents ?? 0),
    ),
    customers_target: Math.max(0, Number(raw.customers_target ?? 0)),
    customers_current: Math.max(0, Number(raw.customers_current ?? 0)),
    notes: (raw.notes as string | null) ?? null,
    updated_by: (raw.updated_by as string | null) ?? null,
    updated_at: String(raw.updated_at ?? new Date().toISOString()),
  };
}

export function isOpsProductStageId(value: string): value is OpsProductStageId {
  return STAGE_SET.has(value);
}

export function stageCategoryFor(
  stage: OpsProductStageId,
): "mvp_today" | "stage_beta" | "stage_final" {
  return OPS_PRODUCT_STAGES.find((s) => s.id === stage)!.category;
}

export async function getOpsCompanyTargets(): Promise<OpsCompanyTargets> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return DEFAULTS;

  const { data, error } = await admin
    .from("esi_ops_company_targets")
    .select("*")
    .eq("id", "default")
    .maybeSingle();

  if (error) {
    if (/esi_ops_company_targets|relation|does not exist/i.test(error.message)) {
      return DEFAULTS;
    }
    console.error("[ops-targets] get", error.message);
    return DEFAULTS;
  }
  if (!data) {
    const { data: inserted } = await admin
      .from("esi_ops_company_targets")
      .insert({ id: "default" })
      .select("*")
      .maybeSingle();
    return inserted ? mapRow(inserted as Record<string, unknown>) : DEFAULTS;
  }
  return mapRow(data as Record<string, unknown>);
}

export async function updateOpsCompanyTargets(input: {
  patch: Partial<{
    current_stage: OpsProductStageId;
    funding_target_cents: number;
    funding_raised_cents: number;
    monthly_income_target_cents: number;
    monthly_income_current_cents: number;
    customers_target: number;
    customers_current: number;
    notes: string | null;
  }>;
  updatedBy?: string | null;
}): Promise<OpsCompanyTargets | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  await admin.from("esi_ops_company_targets").upsert({ id: "default" }, { onConflict: "id" });

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    updated_by: input.updatedBy?.trim().toLowerCase() || null,
  };
  const p = input.patch;
  if (p.current_stage !== undefined) patch.current_stage = p.current_stage;
  if (p.funding_target_cents !== undefined) {
    patch.funding_target_cents = Math.max(0, Math.round(p.funding_target_cents));
  }
  if (p.funding_raised_cents !== undefined) {
    patch.funding_raised_cents = Math.max(0, Math.round(p.funding_raised_cents));
  }
  if (p.monthly_income_target_cents !== undefined) {
    patch.monthly_income_target_cents = Math.max(
      0,
      Math.round(p.monthly_income_target_cents),
    );
  }
  if (p.monthly_income_current_cents !== undefined) {
    patch.monthly_income_current_cents = Math.max(
      0,
      Math.round(p.monthly_income_current_cents),
    );
  }
  if (p.customers_target !== undefined) {
    patch.customers_target = Math.max(0, Math.round(p.customers_target));
  }
  if (p.customers_current !== undefined) {
    patch.customers_current = Math.max(0, Math.round(p.customers_current));
  }
  if (p.notes !== undefined) {
    patch.notes = p.notes?.trim().slice(0, 4000) || null;
  }

  const { data, error } = await admin
    .from("esi_ops_company_targets")
    .update(patch)
    .eq("id", "default")
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[ops-targets] update", error.message);
    return null;
  }
  return data ? mapRow(data as Record<string, unknown>) : null;
}

/** Dollars → cents for form inputs. */
export function dollarsToCents(raw: string | number): number {
  const n = typeof raw === "number" ? raw : Number(String(raw).replace(/[$,\s]/g, ""));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
}

export function centsToDollarInput(cents: number): string {
  return (Math.max(0, cents) / 100).toFixed(2);
}
