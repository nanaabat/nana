import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { TestWindow } from "@/lib/beta/join-beta-program";
import { etParts } from "@/lib/issues/et-time";

export type EligibleTester = {
  email: string;
  name: string | null;
  betaRequestId: string;
  programEndsAt: string | null;
  testWindows: TestWindow[];
  promptsPausedUntil: string | null;
  cohort: string;
};

function parseWindows(raw: unknown): TestWindow[] {
  if (!Array.isArray(raw)) return [];
  const out: TestWindow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const w = item as { weekday?: unknown; hour?: unknown };
    const weekday = Number(w.weekday);
    const hour = Number(w.hour);
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 5) continue;
    if (!Number.isInteger(hour) || hour < 9 || hour > 20) continue;
    out.push({ weekday, hour });
  }
  return out;
}

/**
 * Testers who may receive Issue Care prompt emails:
 * accepted, not discontinued, within 1-month program window (or continued),
 * prompts not paused.
 */
export async function listEligiblePromptTesters(now = new Date()): Promise<EligibleTester[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const nowIso = now.toISOString();
  const { data: requests, error } = await admin
    .from("beta_code_requests")
    .select("id, email, name, program_ends_at, discontinued_at, status")
    .eq("status", "accepted")
    .is("discontinued_at", null)
    .gt("program_ends_at", nowIso)
    .limit(2000);

  if (error) {
    console.error("[issue-care] listEligiblePromptTesters", error.message);
    return [];
  }

  const rows = requests ?? [];
  if (!rows.length) return [];

  const emails = rows.map((r) => String(r.email).toLowerCase());
  const { data: profiles } = await admin
    .from("beta_tester_profiles")
    .select("email, name, test_windows, prompts_paused_until, cohort, beta_request_id")
    .in("email", emails);

  const byEmail = new Map(
    (profiles ?? []).map((p) => [String(p.email).toLowerCase(), p]),
  );

  const out: EligibleTester[] = [];
  for (const r of rows) {
    const email = String(r.email).toLowerCase();
    const profile = byEmail.get(email);
    const paused = profile?.prompts_paused_until
      ? new Date(String(profile.prompts_paused_until)).getTime() > now.getTime()
      : false;
    if (paused) continue;

    out.push({
      email,
      name: (profile?.name as string | null) || (r.name as string | null) || null,
      betaRequestId: String(r.id),
      programEndsAt: (r.program_ends_at as string | null) ?? null,
      testWindows: parseWindows(profile?.test_windows),
      promptsPausedUntil: (profile?.prompts_paused_until as string | null) ?? null,
      cohort: String(profile?.cohort ?? "beta"),
    });
  }
  return out;
}

export async function hasReportOnEtDay(
  email: string,
  etDateStr: string,
): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;

  // Compare created_at against a wide UTC window that covers the ET day.
  const start = new Date(`${etDateStr}T00:00:00.000-05:00`);
  const end = new Date(`${etDateStr}T23:59:59.999-04:00`);
  // Expand window to cover EST/EDT ambiguity
  const wideStart = new Date(start.getTime() - 3 * 60 * 60 * 1000);
  const wideEnd = new Date(end.getTime() + 3 * 60 * 60 * 1000);

  const { data, error } = await admin
    .from("program_issues")
    .select("id, created_at, nothing_to_report")
    .eq("reporter_email", email.trim().toLowerCase())
    .gte("created_at", wideStart.toISOString())
    .lte("created_at", wideEnd.toISOString())
    .limit(50);

  if (error) {
    console.error("[issue-care] hasReportOnEtDay", error.message);
    return false;
  }

  for (const row of data ?? []) {
    const p = etParts(new Date(String(row.created_at)));
    if (p.dateStr === etDateStr) return true;
  }
  return false;
}

export async function hasReportInEtWeek(
  email: string,
  weekStart: string,
): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;

  const start = new Date(`${weekStart}T00:00:00.000-05:00`);
  const end = new Date(start.getTime() + 8 * 24 * 60 * 60 * 1000);

  const { count, error } = await admin
    .from("program_issues")
    .select("id", { count: "exact", head: true })
    .eq("reporter_email", email.trim().toLowerCase())
    .gte("created_at", start.toISOString())
    .lt("created_at", end.toISOString());

  if (error) {
    console.error("[issue-care] hasReportInEtWeek", error.message);
    return false;
  }
  return (count ?? 0) > 0;
}

export async function hasCheckinForWeek(
  email: string,
  weekStart: string,
): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const { data, error } = await admin
    .from("program_checkins")
    .select("id")
    .eq("email", email.trim().toLowerCase())
    .eq("week_start", weekStart)
    .maybeSingle();
  if (error) return false;
  return Boolean(data?.id);
}
