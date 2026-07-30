import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { etParts } from "@/lib/issues/et-time";

export type HoursLogRow = {
  email: string;
  et_date: string;
  minutes_tested: number;
  windows_scheduled: number;
  note: string | null;
  created_at: string;
};

export async function upsertHoursLog(input: {
  email: string;
  betaRequestId?: string | null;
  minutesTested: number;
  windowsScheduled: number;
  note?: string | null;
  etDate?: string;
}): Promise<HoursLogRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const email = input.email.trim().toLowerCase();
  const etDate = input.etDate || etParts().dateStr;
  const minutes = Math.max(0, Math.min(24 * 60, Math.round(input.minutesTested)));
  const windows = Math.max(0, Math.min(40, Math.round(input.windowsScheduled)));

  const { data, error } = await admin
    .from("program_hours_logs")
    .upsert(
      {
        email,
        beta_request_id: input.betaRequestId ?? null,
        et_date: etDate,
        minutes_tested: minutes,
        windows_scheduled: windows,
        note: input.note?.trim().slice(0, 2000) || null,
      },
      { onConflict: "email,et_date" },
    )
    .select("email, et_date, minutes_tested, windows_scheduled, note, created_at")
    .single();

  if (error) {
    if (!/program_hours_logs|does not exist/i.test(error.message)) {
      console.error("[program_hours_logs]", error.message);
    }
    return null;
  }
  return {
    email: String(data.email),
    et_date: String(data.et_date),
    minutes_tested: Number(data.minutes_tested),
    windows_scheduled: Number(data.windows_scheduled),
    note: (data.note as string | null) ?? null,
    created_at: String(data.created_at),
  };
}

export async function listHoursLogsForEmail(
  email: string,
  limit = 14,
): Promise<HoursLogRow[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("program_hours_logs")
    .select("email, et_date, minutes_tested, windows_scheduled, note, created_at")
    .eq("email", email.trim().toLowerCase())
    .order("et_date", { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return data.map((row) => ({
    email: String(row.email),
    et_date: String(row.et_date),
    minutes_tested: Number(row.minutes_tested),
    windows_scheduled: Number(row.windows_scheduled),
    note: (row.note as string | null) ?? null,
    created_at: String(row.created_at),
  }));
}
