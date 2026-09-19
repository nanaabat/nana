import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { parseTestWindows, type TestWindow } from "@/lib/beta/join-beta-program";
import { countIssuesByEmails } from "@/lib/db/program-issues";
import { BETA_PROGRAM_MONTH_DAYS } from "@/lib/issues/types";

export type BetaTesterProfileRow = {
  id: string;
  email: string;
  name: string | null;
  user_id: string | null;
  beta_request_id: string | null;
  warm_join_id: string | null;
  cohort: string;
  test_windows: TestWindow[];
  prompts_paused_until: string | null;
  created_at: string;
  updated_at: string;
};

function parseWindows(raw: unknown): TestWindow[] {
  return parseTestWindows(raw);
}

function mapProfile(raw: Record<string, unknown>): BetaTesterProfileRow {
  return {
    id: String(raw.id),
    email: String(raw.email).toLowerCase(),
    name: (raw.name as string | null) ?? null,
    user_id: (raw.user_id as string | null) ?? null,
    beta_request_id: (raw.beta_request_id as string | null) ?? null,
    warm_join_id: (raw.warm_join_id as string | null) ?? null,
    cohort: String(raw.cohort ?? "beta"),
    test_windows: parseWindows(raw.test_windows),
    prompts_paused_until: (raw.prompts_paused_until as string | null) ?? null,
    created_at: String(raw.created_at),
    updated_at: String(raw.updated_at),
  };
}

export async function getTesterProfileByEmail(
  email: string,
): Promise<BetaTesterProfileRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("beta_tester_profiles")
    .select("*")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();
  if (error || !data) return null;
  return mapProfile(data as Record<string, unknown>);
}

export async function upsertTesterProfile(input: {
  email: string;
  name?: string | null;
  userId?: string | null;
  betaRequestId?: string | null;
  warmJoinId?: string | null;
  cohort?: string;
  testWindows?: TestWindow[];
}): Promise<BetaTesterProfileRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const email = input.email.trim().toLowerCase();
  const row = {
    email,
    name: input.name?.trim() || null,
    user_id: input.userId ?? null,
    beta_request_id: input.betaRequestId ?? null,
    warm_join_id: input.warmJoinId ?? null,
    cohort: input.cohort ?? "beta",
    test_windows: input.testWindows ?? [],
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await admin
    .from("beta_tester_profiles")
    .upsert(row, { onConflict: "email" })
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("[beta_tester_profiles] upsert", error.message);
    return null;
  }
  return data ? mapProfile(data as Record<string, unknown>) : null;
}

export async function updateTesterWindows(input: {
  email: string;
  testWindows: TestWindow[];
}): Promise<BetaTesterProfileRow | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("beta_tester_profiles")
    .update({
      test_windows: input.testWindows,
      updated_at: new Date().toISOString(),
    })
    .eq("email", input.email.trim().toLowerCase())
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("[beta_tester_profiles] update windows", error.message);
    return null;
  }
  return data ? mapProfile(data as Record<string, unknown>) : null;
}

export async function pauseTesterPrompts(input: {
  email: string;
  until: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin
    .from("beta_tester_profiles")
    .update({
      prompts_paused_until: input.until,
      updated_at: new Date().toISOString(),
    })
    .eq("email", input.email.trim().toLowerCase());
}

/** After accept: ensure profile exists and copy warm-join windows when present. */
export async function ensureTesterProfileOnAccept(input: {
  email: string;
  name?: string | null;
  betaRequestId: string;
  warmJoinId?: string | null;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  let windows: TestWindow[] = [];
  if (input.warmJoinId) {
    const { data: w } = await admin
      .from("beta_warm_joins")
      .select("test_windows")
      .eq("id", input.warmJoinId)
      .maybeSingle();
    windows = parseWindows(w?.test_windows);
  }

  const existing = await getTesterProfileByEmail(input.email);
  await upsertTesterProfile({
    email: input.email,
    name: input.name ?? existing?.name,
    betaRequestId: input.betaRequestId,
    warmJoinId: input.warmJoinId ?? existing?.warm_join_id,
    testWindows: windows.length ? windows : existing?.test_windows ?? [],
    cohort: existing?.cohort ?? "beta",
    userId: existing?.user_id,
  });
}

export async function discontinueBetaRequest(params: {
  requestId: string;
  adminUserId: string;
  reason?: string | null;
}): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const { error } = await admin
    .from("beta_code_requests")
    .update({
      discontinued_at: new Date().toISOString(),
      discontinued_by: params.adminUserId,
      discontinued_reason: params.reason?.trim() || null,
    })
    .eq("id", params.requestId)
    .eq("status", "accepted")
    .is("discontinued_at", null);
  return !error;
}

/** Extend program by another month from max(now, current end) and renew complimentary seat. */
export async function continueBetaRequest(params: {
  requestId: string;
}): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const { data: row } = await admin
    .from("beta_code_requests")
    .select("program_ends_at, email, invite_code_id")
    .eq("id", params.requestId)
    .eq("status", "accepted")
    .maybeSingle();
  if (!row) return false;
  const currentEnd = row.program_ends_at
    ? new Date(String(row.program_ends_at)).getTime()
    : Date.now();
  const base = Math.max(Date.now(), currentEnd);
  const nextEnd = new Date(
    base + BETA_PROGRAM_MONTH_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();
  const { error } = await admin
    .from("beta_code_requests")
    .update({
      program_ends_at: nextEnd,
      continued_at: new Date().toISOString(),
      discontinued_at: null,
      discontinued_by: null,
      discontinued_reason: null,
    })
    .eq("id", params.requestId)
    .eq("status", "accepted");
  if (error) return false;

  const email = String(row.email ?? "")
    .trim()
    .toLowerCase();
  if (email) {
    const { syncComplimentarySeatToProgramEnd } = await import(
      "@/lib/billing/sync-tester-complimentary-seat"
    );
    const seat = await syncComplimentarySeatToProgramEnd({
      email,
      programEndsAt: nextEnd,
      inviteCodeId: row.invite_code_id != null ? String(row.invite_code_id) : null,
    });
    if (!seat.ok) {
      console.error("[continueBetaRequest] seat sync failed", email, seat.reason);
    }
  }
  return true;
}

export async function listAcceptedTestersWithReportCounts(limit = 500): Promise<
  {
    requestId: string;
    email: string;
    name: string | null;
    programStartsAt: string | null;
    programEndsAt: string | null;
    discontinuedAt: string | null;
    reportCount: number;
    openCount: number;
    testWindows: TestWindow[];
  }[]
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data: requests, error } = await admin
    .from("beta_code_requests")
    .select(
      "id, email, name, program_starts_at, program_ends_at, discontinued_at, status, processed_at",
    )
    .eq("status", "accepted")
    .order("processed_at", { ascending: false })
    .limit(limit);

  if (error || !requests?.length) return [];

  const emails = requests.map((r) => String(r.email).toLowerCase());

  const [{ data: profiles }, counts] = await Promise.all([
    admin
      .from("beta_tester_profiles")
      .select("email, test_windows")
      .in("email", emails),
    countIssuesByEmails(emails),
  ]);

  const windowsByEmail = new Map(
    (profiles ?? []).map((p) => [
      String(p.email).toLowerCase(),
      parseWindows(p.test_windows),
    ]),
  );

  return requests.map((r) => {
    const email = String(r.email).toLowerCase();
    const c = counts.get(email) ?? { total: 0, open: 0 };
    return {
      requestId: String(r.id),
      email,
      name: (r.name as string | null) ?? null,
      programStartsAt: (r.program_starts_at as string | null) ?? null,
      programEndsAt: (r.program_ends_at as string | null) ?? null,
      discontinuedAt: (r.discontinued_at as string | null) ?? null,
      reportCount: c.total,
      openCount: c.open,
      testWindows: windowsByEmail.get(email) ?? [],
    };
  });
}
