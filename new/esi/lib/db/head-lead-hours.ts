import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { HEAD_LEAD_PAY_PER_HOUR } from "@/lib/beta/head-lead-program";

export type HeadLeadHourLog = {
  id: string;
  lead_id: string;
  work_date: string;
  hours: number;
  note: string | null;
  created_at: string;
};

function mapLog(row: Record<string, unknown>): HeadLeadHourLog {
  return {
    id: String(row.id),
    lead_id: String(row.lead_id),
    work_date: String(row.work_date).slice(0, 10),
    hours: Number(row.hours),
    note: row.note ? String(row.note) : null,
    created_at: String(row.created_at),
  };
}

export function payCentsPerHour(override?: number | null): number {
  if (typeof override === "number" && override > 0) return override;
  return Math.round(HEAD_LEAD_PAY_PER_HOUR * 100);
}

export async function listHourLogsForLead(
  leadId: string,
  limit = 60,
): Promise<HeadLeadHourLog[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("head_lead_hour_logs")
    .select("*")
    .eq("lead_id", leadId)
    .order("work_date", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("[head-lead-hours] list", error.message);
    return [];
  }
  return ((data ?? []) as Record<string, unknown>[]).map(mapLog);
}

export async function sumHoursForLeadMonth(
  leadId: string,
  periodMonth: string,
): Promise<number> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return 0;
  const start = periodMonth.slice(0, 10);
  const d = new Date(`${start}T00:00:00Z`);
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  const endIso = end.toISOString().slice(0, 10);

  const { data, error } = await admin
    .from("head_lead_hour_logs")
    .select("hours")
    .eq("lead_id", leadId)
    .gte("work_date", start)
    .lt("work_date", endIso);

  if (error) {
    console.error("[head-lead-hours] sum", error.message);
    return 0;
  }
  return ((data ?? []) as { hours: number }[]).reduce((n, row) => n + Number(row.hours || 0), 0);
}

export async function insertHourLog(params: {
  leadId: string;
  hours: number;
  workDate?: string;
  note?: string | null;
}): Promise<
  | { ok: true; log: HeadLeadHourLog }
  | { ok: false; reason: "not_configured" | "invalid_hours" | "db_error"; detail?: string }
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const hours = Number(params.hours);
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
    return { ok: false, reason: "invalid_hours" };
  }

  const workDate = (params.workDate?.trim() || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const { data, error } = await admin
    .from("head_lead_hour_logs")
    .insert({
      lead_id: params.leadId,
      work_date: workDate,
      hours,
      note: params.note?.trim()?.slice(0, 500) || null,
    })
    .select("*")
    .single();

  if (error) return { ok: false, reason: "db_error", detail: error.message };
  return { ok: true, log: mapLog(data as Record<string, unknown>) };
}
