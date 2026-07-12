import { createHmac, timingSafeEqual } from "crypto";
import { env } from "@/config/env";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { etParts } from "@/lib/issues/et-time";
import {
  bearerHmacSecret,
  FORM_TOKEN_TTL_SEC,
} from "@/lib/security/bearer-token-limits";
import type { TestWindow } from "@/lib/beta/join-beta-program";

export type TestStationMark = {
  id: string;
  email: string;
  beta_request_id: string | null;
  et_date: string;
  hour: number;
  pre_test_sent_at: string | null;
  marked_done_at: string | null;
  about_to_start_sent_at: string | null;
  last_admin_action_at: string | null;
  last_admin_action: string | null;
};

export type TestStationTokenPayload = {
  email: string;
  etDate: string;
  /** null = mark all windows for that ET day */
  hour: number | null;
  betaRequestId?: string | null;
  exp: number;
};

function b64url(buf: Buffer | string): string {
  const b = typeof buf === "string" ? Buffer.from(buf, "utf8") : buf;
  return b.toString("base64url");
}

function sign(payloadB64: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

/** UTC instant for an America/New_York civil date + hour. */
export function etInstantForHour(dateStr: string, hour: number): Date {
  // Search a generous window around the civil day.
  const guess = new Date(`${dateStr}T${String(Math.max(0, hour - 1)).padStart(2, "0")}:00:00.000Z`);
  let t = guess.getTime() - 6 * 60 * 60 * 1000;
  const end = guess.getTime() + 30 * 60 * 60 * 1000;
  for (; t < end; t += 5 * 60 * 1000) {
    const p = etParts(new Date(t));
    if (p.dateStr === dateStr && p.hour === hour && p.minute < 10) {
      return new Date(t);
    }
  }
  // EDT fallback
  return new Date(`${dateStr}T${String(hour).padStart(2, "0")}:00:00-04:00`);
}

export function createTestStationToken(input: {
  email: string;
  etDate: string;
  hour?: number | null;
  betaRequestId?: string | null;
  ttlSec?: number;
}): string | null {
  const secret = bearerHmacSecret();
  if (!secret) return null;
  const payload: TestStationTokenPayload = {
    email: input.email.trim().toLowerCase(),
    etDate: input.etDate,
    hour: input.hour ?? null,
    betaRequestId: input.betaRequestId ?? null,
    exp: Math.floor(Date.now() / 1000) + (input.ttlSec ?? FORM_TOKEN_TTL_SEC * 2),
  };
  const payloadB64 = b64url(JSON.stringify(payload));
  return `${payloadB64}.${sign(payloadB64, secret)}`;
}

export function verifyTestStationToken(
  token: string,
): TestStationTokenPayload | null {
  const secret = bearerHmacSecret();
  if (!secret || !token.includes(".")) return null;
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return null;
  const expected = sign(payloadB64, secret);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8"),
    ) as TestStationTokenPayload;
    if (!payload.email || !payload.etDate || typeof payload.exp !== "number") {
      return null;
    }
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      email: payload.email.trim().toLowerCase(),
      etDate: payload.etDate,
      hour:
        payload.hour == null || Number.isNaN(Number(payload.hour))
          ? null
          : Number(payload.hour),
      betaRequestId: payload.betaRequestId ?? null,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export function testStationDoneUrl(input: {
  email: string;
  etDate: string;
  hour?: number | null;
  betaRequestId?: string | null;
}): string {
  const base = (env.NEXT_PUBLIC_APP_URL || "https://tryesi.com").replace(
    /\/$/,
    "",
  );
  const token = createTestStationToken(input);
  const q = new URLSearchParams();
  if (token) q.set("t", token);
  return `${base}/test/done?${q.toString()}`;
}

function mapMark(raw: Record<string, unknown>): TestStationMark {
  return {
    id: String(raw.id),
    email: String(raw.email).toLowerCase(),
    beta_request_id: (raw.beta_request_id as string | null) ?? null,
    et_date: String(raw.et_date).slice(0, 10),
    hour: Number(raw.hour),
    pre_test_sent_at: (raw.pre_test_sent_at as string | null) ?? null,
    marked_done_at: (raw.marked_done_at as string | null) ?? null,
    about_to_start_sent_at: (raw.about_to_start_sent_at as string | null) ?? null,
    last_admin_action_at: (raw.last_admin_action_at as string | null) ?? null,
    last_admin_action: (raw.last_admin_action as string | null) ?? null,
  };
}

export async function listTestStationMarks(params: {
  fromDate: string;
  toDate: string;
}): Promise<TestStationMark[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];
  const { data, error } = await admin
    .from("beta_test_session_marks")
    .select("*")
    .gte("et_date", params.fromDate)
    .lte("et_date", params.toDate)
    .limit(2000);
  if (error) {
    if (/beta_test_session_marks|relation|does not exist/i.test(error.message)) {
      return [];
    }
    console.error("[test-station] list marks", error.message);
    return [];
  }
  return (data ?? []).map((r) => mapMark(r as Record<string, unknown>));
}

export async function ensureTestStationMark(input: {
  email: string;
  etDate: string;
  hour: number;
  betaRequestId?: string | null;
}): Promise<TestStationMark | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const email = input.email.trim().toLowerCase();
  const { data: existing } = await admin
    .from("beta_test_session_marks")
    .select("*")
    .eq("email", email)
    .eq("et_date", input.etDate)
    .eq("hour", input.hour)
    .maybeSingle();
  if (existing) return mapMark(existing as Record<string, unknown>);

  const { data, error } = await admin
    .from("beta_test_session_marks")
    .insert({
      email,
      et_date: input.etDate,
      hour: input.hour,
      beta_request_id: input.betaRequestId ?? null,
    })
    .select("*")
    .maybeSingle();
  if (error) {
    if (/duplicate|unique/i.test(error.message)) {
      const { data: again } = await admin
        .from("beta_test_session_marks")
        .select("*")
        .eq("email", email)
        .eq("et_date", input.etDate)
        .eq("hour", input.hour)
        .maybeSingle();
      return again ? mapMark(again as Record<string, unknown>) : null;
    }
    console.error("[test-station] ensure mark", error.message);
    return null;
  }
  return data ? mapMark(data as Record<string, unknown>) : null;
}

export async function markTestStationDone(input: {
  email: string;
  etDate: string;
  hour?: number | null;
  betaRequestId?: string | null;
  windows?: TestWindow[];
}): Promise<{ marked: number }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { marked: 0 };
  const email = input.email.trim().toLowerCase();

  let targetHours: number[] = [];
  if (input.hour != null) {
    targetHours = [input.hour];
  } else if (input.windows?.length) {
    targetHours = [...new Set(input.windows.map((w) => w.hour))];
  } else {
    const { data: rows } = await admin
      .from("beta_test_session_marks")
      .select("hour")
      .eq("email", email)
      .eq("et_date", input.etDate);
    targetHours = (rows ?? []).map((r) => Number(r.hour));
  }

  const unique = [
    ...new Set(
      [...targetHours, ...(input.hour != null ? [input.hour] : [])].filter(
        (h) => Number.isInteger(h) && h >= 9 && h <= 20,
      ),
    ),
  ];
  if (!unique.length) return { marked: 0 };

  let marked = 0;
  const now = new Date().toISOString();
  for (const hour of unique) {
    await ensureTestStationMark({
      email,
      etDate: input.etDate,
      hour,
      betaRequestId: input.betaRequestId,
    });
    const { data, error } = await admin
      .from("beta_test_session_marks")
      .update({ marked_done_at: now })
      .eq("email", email)
      .eq("et_date", input.etDate)
      .eq("hour", hour)
      .select("id, marked_done_at")
      .maybeSingle();
    if (!error && data) marked += 1;
    else if (error) {
      const { data: existing } = await admin
        .from("beta_test_session_marks")
        .select("marked_done_at")
        .eq("email", email)
        .eq("et_date", input.etDate)
        .eq("hour", hour)
        .maybeSingle();
      if (existing?.marked_done_at) marked += 1;
    }
  }
  return { marked };
}

export async function markPreTestSent(input: {
  email: string;
  etDate: string;
  hours: number[];
  betaRequestId?: string | null;
  adminAction?: string | null;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const now = new Date().toISOString();
  for (const hour of input.hours) {
    await ensureTestStationMark({
      email: input.email,
      etDate: input.etDate,
      hour,
      betaRequestId: input.betaRequestId,
    });
    const patch: Record<string, string> = { pre_test_sent_at: now };
    if (input.adminAction) {
      patch.last_admin_action = input.adminAction;
      patch.last_admin_action_at = now;
    }
    const { error } = await admin
      .from("beta_test_session_marks")
      .update(patch)
      .eq("email", input.email.trim().toLowerCase())
      .eq("et_date", input.etDate)
      .eq("hour", hour)
      .is("pre_test_sent_at", null);
    if (error && /last_admin_action|column/i.test(error.message) && input.adminAction) {
      await admin
        .from("beta_test_session_marks")
        .update({ pre_test_sent_at: now })
        .eq("email", input.email.trim().toLowerCase())
        .eq("et_date", input.etDate)
        .eq("hour", hour)
        .is("pre_test_sent_at", null);
    } else if (error) {
      console.error("[test-station] mark pretest", error.message);
    }
  }
}

export async function recordTestStationAdminAction(input: {
  email: string;
  etDate: string;
  hours: number[];
  action: string;
  betaRequestId?: string | null;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const now = new Date().toISOString();
  for (const hour of input.hours) {
    await ensureTestStationMark({
      email: input.email,
      etDate: input.etDate,
      hour,
      betaRequestId: input.betaRequestId,
    });
    const { error } = await admin
      .from("beta_test_session_marks")
      .update({
        last_admin_action: input.action,
        last_admin_action_at: now,
      })
      .eq("email", input.email.trim().toLowerCase())
      .eq("et_date", input.etDate)
      .eq("hour", hour);
    if (error && !/last_admin_action|column/i.test(error.message)) {
      console.error("[test-station] admin action", error.message);
    }
  }
}

export type AcceptedTesterWindowsRow = {
  email: string;
  name: string | null;
  betaRequestId: string;
  testWindows: TestWindow[];
  missingWindows: boolean;
};

/** Accepted, active testers — including those with empty test_windows. */
export async function listAcceptedTestersWithWindows(): Promise<
  AcceptedTesterWindowsRow[]
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data: requests, error } = await admin
    .from("beta_code_requests")
    .select("id, email, name, program_ends_at, discontinued_at, status")
    .eq("status", "accepted")
    .is("discontinued_at", null)
    .limit(500);
  if (error || !requests?.length) return [];

  const emails = requests.map((r) => String(r.email).toLowerCase());
  const { data: profiles } = await admin
    .from("beta_tester_profiles")
    .select("email, name, test_windows, beta_request_id")
    .in("email", emails);

  const byEmail = new Map(
    (profiles ?? []).map((p) => [String(p.email).toLowerCase(), p]),
  );

  const now = Date.now();
  const out: AcceptedTesterWindowsRow[] = [];
  for (const r of requests) {
    const email = String(r.email).toLowerCase();
    const ends = r.program_ends_at
      ? new Date(String(r.program_ends_at)).getTime()
      : null;
    if (ends && ends < now) continue;
    const profile = byEmail.get(email);
    const windowsRaw = profile?.test_windows;
    const testWindows: TestWindow[] = [];
    if (Array.isArray(windowsRaw)) {
      for (const item of windowsRaw) {
        if (!item || typeof item !== "object") continue;
        const w = item as { weekday?: unknown; hour?: unknown };
        const weekday = Number(w.weekday);
        const hour = Number(w.hour);
        if (!Number.isInteger(weekday) || weekday < 1 || weekday > 5) continue;
        if (!Number.isInteger(hour) || hour < 9 || hour > 20) continue;
        testWindows.push({ weekday, hour });
      }
    }
    out.push({
      email,
      name: (profile?.name as string | null) ?? (r.name as string | null) ?? null,
      betaRequestId: String(r.id),
      testWindows,
      missingWindows: testWindows.length === 0,
    });
  }
  return out;
}

export async function updateTesterTestWindows(input: {
  email: string;
  testWindows: TestWindow[];
  name?: string | null;
  betaRequestId?: string | null;
}): Promise<{ ok: true } | { ok: false; reason: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return { ok: false, reason: "not_configured" };

  const email = input.email.trim().toLowerCase();
  const { data: request } = await admin
    .from("beta_code_requests")
    .select("id, email, name, status, discontinued_at, program_ends_at")
    .eq("email", email)
    .eq("status", "accepted")
    .is("discontinued_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!request) {
    return { ok: false, reason: "not_accepted_tester" };
  }

  const betaRequestId = input.betaRequestId ?? String(request.id);
  const name =
    input.name?.trim() ||
    (request.name as string | null) ||
    email.split("@")[0] ||
    email;

  const { data: existing } = await admin
    .from("beta_tester_profiles")
    .select("email")
    .eq("email", email)
    .maybeSingle();

  if (existing) {
    const { error } = await admin
      .from("beta_tester_profiles")
      .update({
        test_windows: input.testWindows,
        beta_request_id: betaRequestId,
        name,
        updated_at: new Date().toISOString(),
      })
      .eq("email", email);
    if (error) {
      console.error("[test-station] update windows", error.message);
      return { ok: false, reason: error.message };
    }
  } else {
    const { error } = await admin.from("beta_tester_profiles").insert({
      email,
      name,
      beta_request_id: betaRequestId,
      test_windows: input.testWindows,
    });
    if (error) {
      console.error("[test-station] insert windows", error.message);
      return { ok: false, reason: error.message };
    }
  }
  return { ok: true };
}

export type ActiveTesterForStation = {
  email: string;
  name: string | null;
  betaRequestId: string | null;
  testWindows: TestWindow[];
  programEndsAt: string | null;
  discontinuedAt: string | null;
};

export async function listActiveTestersForStation(): Promise<
  ActiveTesterForStation[]
> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data: requests, error } = await admin
    .from("beta_code_requests")
    .select("id, email, name, program_ends_at, discontinued_at, status")
    .eq("status", "accepted")
    .is("discontinued_at", null)
    .limit(500);
  if (error || !requests?.length) return [];

  const emails = requests.map((r) => String(r.email).toLowerCase());
  const { data: profiles } = await admin
    .from("beta_tester_profiles")
    .select("email, name, test_windows, beta_request_id")
    .in("email", emails);

  const byEmail = new Map(
    (profiles ?? []).map((p) => [String(p.email).toLowerCase(), p]),
  );

  const now = Date.now();
  const out: ActiveTesterForStation[] = [];
  for (const r of requests) {
    const email = String(r.email).toLowerCase();
    const ends = r.program_ends_at
      ? new Date(String(r.program_ends_at)).getTime()
      : null;
    if (ends && ends < now) continue;
    const profile = byEmail.get(email);
    const windowsRaw = profile?.test_windows;
    const testWindows: TestWindow[] = [];
    if (Array.isArray(windowsRaw)) {
      for (const item of windowsRaw) {
        if (!item || typeof item !== "object") continue;
        const w = item as { weekday?: unknown; hour?: unknown };
        const weekday = Number(w.weekday);
        const hour = Number(w.hour);
        if (!Number.isInteger(weekday) || weekday < 1 || weekday > 5) continue;
        if (!Number.isInteger(hour) || hour < 9 || hour > 20) continue;
        testWindows.push({ weekday, hour });
      }
    }
    if (!testWindows.length) continue;
    out.push({
      email,
      name: (profile?.name as string | null) ?? (r.name as string | null) ?? null,
      betaRequestId: String(r.id),
      testWindows,
      programEndsAt: (r.program_ends_at as string | null) ?? null,
      discontinuedAt: null,
    });
  }
  return out;
}

/** Expand recurring test windows into station events for [from,to] (ISO). */
export function expandTestStationSessions(input: {
  testers: ActiveTesterForStation[];
  fromIso: string;
  toIso: string;
  marks: TestStationMark[];
}): Array<{
  id: string;
  email: string;
  name: string | null;
  etDate: string;
  hour: number;
  startsAt: string;
  endsAt: string;
  done: boolean;
  betaRequestId: string | null;
}> {
  const from = new Date(input.fromIso).getTime();
  const to = new Date(input.toIso).getTime();
  const markKey = new Set(
    input.marks
      .filter((m) => m.marked_done_at)
      .map((m) => `${m.email}|${m.et_date}|${m.hour}`),
  );

  const out: Array<{
    id: string;
    email: string;
    name: string | null;
    etDate: string;
    hour: number;
    startsAt: string;
    endsAt: string;
    done: boolean;
    betaRequestId: string | null;
  }> = [];

  // Walk each day in range (by stepping 12h to cover TZ edges)
  for (let t = from; t <= to; t += 12 * 60 * 60 * 1000) {
    const p = etParts(new Date(t));
    if (p.weekday < 1 || p.weekday > 5) continue;
    for (const tester of input.testers) {
      for (const w of tester.testWindows) {
        if (w.weekday !== p.weekday) continue;
        const starts = etInstantForHour(p.dateStr, w.hour);
        const ends = new Date(starts.getTime() + 60 * 60 * 1000);
        if (starts.getTime() < from || starts.getTime() > to) continue;
        const key = `${tester.email}|${p.dateStr}|${w.hour}`;
        // Dedup (12h walk can hit same civil day twice)
        if (out.some((e) => e.id === `test:${key}`)) continue;
        out.push({
          id: `test:${key}`,
          email: tester.email,
          name: tester.name,
          etDate: p.dateStr,
          hour: w.hour,
          startsAt: starts.toISOString(),
          endsAt: ends.toISOString(),
          done: markKey.has(key),
          betaRequestId: tester.betaRequestId,
        });
      }
    }
  }
  return out.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
