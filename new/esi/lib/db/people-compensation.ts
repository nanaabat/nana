import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

export type EmploymentClass = "w2" | "1099" | "founder_equity" | "advisor_equity";
export type EquityType = "none" | "options" | "rsu" | "shares" | "percent";

export type PersonCompensation = {
  person_id: string;
  employment_class: EmploymentClass;
  work_country: string;
  work_state: string | null;
  currency: string;
  base_salary_cents: number | null;
  bonus_target_percent: number | null;
  bonus_target_cents: number | null;
  equity_type: EquityType;
  equity_percent: number | null;
  equity_shares: number | null;
  strike_price_cents: number | null;
  vesting_months: number;
  cliff_months: number;
  vesting_start: string | null;
  offer_letter_url: string | null;
  usa_checklist: Record<string, boolean>;
  notes: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
};

function mapComp(raw: Record<string, unknown>): PersonCompensation {
  const checklist =
    raw.usa_checklist &&
    typeof raw.usa_checklist === "object" &&
    !Array.isArray(raw.usa_checklist)
      ? (raw.usa_checklist as Record<string, boolean>)
      : {};
  return {
    person_id: String(raw.person_id),
    employment_class: String(raw.employment_class ?? "w2") as EmploymentClass,
    work_country: String(raw.work_country ?? "US"),
    work_state: (raw.work_state as string | null) ?? null,
    currency: String(raw.currency ?? "USD"),
    base_salary_cents:
      raw.base_salary_cents == null ? null : Number(raw.base_salary_cents),
    bonus_target_percent:
      raw.bonus_target_percent == null ? null : Number(raw.bonus_target_percent),
    bonus_target_cents:
      raw.bonus_target_cents == null ? null : Number(raw.bonus_target_cents),
    equity_type: String(raw.equity_type ?? "none") as EquityType,
    equity_percent:
      raw.equity_percent == null ? null : Number(raw.equity_percent),
    equity_shares: raw.equity_shares == null ? null : Number(raw.equity_shares),
    strike_price_cents:
      raw.strike_price_cents == null ? null : Number(raw.strike_price_cents),
    vesting_months: Number(raw.vesting_months ?? 48),
    cliff_months: Number(raw.cliff_months ?? 12),
    vesting_start: raw.vesting_start
      ? String(raw.vesting_start).slice(0, 10)
      : null,
    offer_letter_url: (raw.offer_letter_url as string | null) ?? null,
    usa_checklist: checklist,
    notes: (raw.notes as string | null) ?? null,
    updated_by: (raw.updated_by as string | null) ?? null,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

export async function getPersonCompensation(
  personId: string,
): Promise<PersonCompensation | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("esi_people_compensation")
    .select("*")
    .eq("person_id", personId)
    .maybeSingle();
  if (error) {
    if (/esi_people_compensation|relation|does not exist/i.test(error.message)) {
      return null;
    }
    console.error("[people-comp] get", error.message);
    return null;
  }
  return data ? mapComp(data as Record<string, unknown>) : null;
}

export async function listAllCompensation(): Promise<PersonCompensation[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("esi_people_compensation")
    .select("*")
    .limit(500);
  if (error) {
    if (/esi_people_compensation|relation|does not exist/i.test(error.message)) {
      return [];
    }
    console.error("[people-comp] list", error.message);
    return [];
  }
  return (data ?? []).map((r) => mapComp(r as Record<string, unknown>));
}

export async function upsertPersonCompensation(input: {
  personId: string;
  patch: Partial<{
    employment_class: EmploymentClass;
    work_country: string;
    work_state: string | null;
    currency: string;
    base_salary_cents: number | null;
    bonus_target_percent: number | null;
    bonus_target_cents: number | null;
    equity_type: EquityType;
    equity_percent: number | null;
    equity_shares: number | null;
    strike_price_cents: number | null;
    vesting_months: number;
    cliff_months: number;
    vesting_start: string | null;
    offer_letter_url: string | null;
    usa_checklist: Record<string, boolean>;
    notes: string | null;
  }>;
  updatedBy: string;
}): Promise<PersonCompensation | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const existing = await getPersonCompensation(input.personId);
  const p = input.patch;
  const row = {
    person_id: input.personId,
    employment_class: p.employment_class ?? existing?.employment_class ?? "w2",
    work_country: p.work_country ?? existing?.work_country ?? "US",
    work_state:
      p.work_state !== undefined ? p.work_state : (existing?.work_state ?? null),
    currency: p.currency ?? existing?.currency ?? "USD",
    base_salary_cents:
      p.base_salary_cents !== undefined
        ? p.base_salary_cents
        : (existing?.base_salary_cents ?? null),
    bonus_target_percent:
      p.bonus_target_percent !== undefined
        ? p.bonus_target_percent
        : (existing?.bonus_target_percent ?? null),
    bonus_target_cents:
      p.bonus_target_cents !== undefined
        ? p.bonus_target_cents
        : (existing?.bonus_target_cents ?? null),
    equity_type: p.equity_type ?? existing?.equity_type ?? "none",
    equity_percent:
      p.equity_percent !== undefined
        ? p.equity_percent
        : (existing?.equity_percent ?? null),
    equity_shares:
      p.equity_shares !== undefined
        ? p.equity_shares
        : (existing?.equity_shares ?? null),
    strike_price_cents:
      p.strike_price_cents !== undefined
        ? p.strike_price_cents
        : (existing?.strike_price_cents ?? null),
    vesting_months: p.vesting_months ?? existing?.vesting_months ?? 48,
    cliff_months: p.cliff_months ?? existing?.cliff_months ?? 12,
    vesting_start:
      p.vesting_start !== undefined
        ? p.vesting_start
        : (existing?.vesting_start ?? null),
    offer_letter_url:
      p.offer_letter_url !== undefined
        ? p.offer_letter_url
        : (existing?.offer_letter_url ?? null),
    usa_checklist: p.usa_checklist ?? existing?.usa_checklist ?? {},
    notes: p.notes !== undefined ? p.notes : (existing?.notes ?? null),
    updated_by: input.updatedBy,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await admin
    .from("esi_people_compensation")
    .upsert(row, { onConflict: "person_id" })
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("[people-comp] upsert", error.message);
    return null;
  }
  return data ? mapComp(data as Record<string, unknown>) : null;
}

export function formatUsdFromCents(cents: number | null | undefined): string {
  if (cents == null || Number.isNaN(cents)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}
