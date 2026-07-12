import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { listAcceptedTestersWithReportCounts } from "@/lib/db/beta-tester-profiles";
import { etWeekStart } from "@/lib/issues/et-time";
import type { TestWindow } from "@/lib/beta/join-beta-program";

export type TesterEngagement = {
  requestId: string;
  email: string;
  name: string | null;
  userId: string | null;
  programStartsAt: string | null;
  programEndsAt: string | null;
  discontinuedAt: string | null;
  testWindows: TestWindow[];
  reportCount: number;
  openCount: number;
  reportsByProduct: Record<string, number>;
  reportsThisWeek: number;
  reportsToday: number;
  lastPromptAt: string | null;
  lastPromptStage: string | null;
  promptsThisWeek: number;
  lastCheckinAt: string | null;
  lastCheckinResponse: string | null;
  lastActiveAt: string | null;
  echoConnects7d: number;
  echoRecords7d: number;
  moments7d: number;
  topSurfaces7d: { surface: string; feature: string | null; views: number }[];
  subscriptionStatus: string | null;
};

function maxIso(dates: (string | null | undefined)[]): string | null {
  let best: string | null = null;
  for (const d of dates) {
    if (!d) continue;
    if (!best || d > best) best = d;
  }
  return best;
}

export async function listTesterEngagement(limit = 300): Promise<TesterEngagement[]> {
  const admin = createSupabaseServiceRoleClient();
  const base = await listAcceptedTestersWithReportCounts(limit);
  if (!admin || !base.length) {
    return base.map((t) => ({
      ...t,
      userId: null,
      reportsByProduct: {},
      reportsThisWeek: 0,
      reportsToday: 0,
      lastPromptAt: null,
      lastPromptStage: null,
      promptsThisWeek: 0,
      lastCheckinAt: null,
      lastCheckinResponse: null,
      lastActiveAt: null,
      echoConnects7d: 0,
      echoRecords7d: 0,
      moments7d: 0,
      topSurfaces7d: [],
      subscriptionStatus: null,
    }));
  }

  const emails = base.map((t) => t.email);
  const weekStart = etWeekStart();
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

  const { data: profiles } = await admin
    .from("beta_tester_profiles")
    .select("email, user_id")
    .in("email", emails);

  const userIdByEmail = new Map(
    (profiles ?? []).map((p) => [
      String(p.email).toLowerCase(),
      (p.user_id as string | null) ?? null,
    ]),
  );
  const userIds = [...userIdByEmail.values()].filter(Boolean) as string[];

  const [
    { data: issues },
    { data: checkins },
    { data: prompts },
    { data: events },
    { data: views },
    { data: moments },
    { data: desktop },
    { data: subs },
  ] = await Promise.all([
    admin
      .from("program_issues")
      .select("reporter_email, product, nothing_to_report, created_at")
      .in("reporter_email", emails)
      .limit(5000),
    admin
      .from("program_checkins")
      .select("email, response, created_at, week_start")
      .in("email", emails)
      .order("created_at", { ascending: false })
      .limit(2000),
    admin
      .from("program_prompt_sends")
      .select("email, stage, status, created_at, et_date")
      .in("email", emails)
      .eq("status", "sent")
      .order("created_at", { ascending: false })
      .limit(3000),
    userIds.length ?
      admin
        .from("analytics_events")
        .select("user_id, event, created_at")
        .in("user_id", userIds)
        .gte("created_at", since7d)
        .limit(5000)
    : Promise.resolve({ data: [] as { user_id: string; event: string; created_at: string }[] }),
    userIds.length ?
      admin
        .from("app_page_views")
        .select("user_id, surface, feature, created_at")
        .in("user_id", userIds)
        .gte("created_at", since7d)
        .limit(5000)
    : Promise.resolve({
        data: [] as {
          user_id: string;
          surface: string;
          feature: string | null;
          created_at: string;
        }[],
      }),
    userIds.length ?
      admin
        .from("ooo_moments")
        .select("owner_id, recorded_at")
        .in("owner_id", userIds)
        .gte("recorded_at", since7d)
        .limit(5000)
    : Promise.resolve({ data: [] as { owner_id: string; recorded_at: string }[] }),
    userIds.length ?
      admin
        .from("desktop_auth_requests")
        .select("user_id, user_email, exchanged_at, authenticated_at")
        .in("user_id", userIds)
        .order("exchanged_at", { ascending: false })
        .limit(500)
    : Promise.resolve({
        data: [] as {
          user_id: string;
          user_email: string | null;
          exchanged_at: string | null;
          authenticated_at: string | null;
        }[],
      }),
    userIds.length ?
      admin
        .from("user_subscriptions")
        .select("user_id, status")
        .in("user_id", userIds)
    : Promise.resolve({ data: [] as { user_id: string; status: string }[] }),
  ]);

  const emailByUser = new Map<string, string>();
  for (const [email, uid] of userIdByEmail) {
    if (uid) emailByUser.set(uid, email);
  }

  type Acc = {
    byProduct: Record<string, number>;
    lastIssueAt: string | null;
    reportsThisWeek: number;
    reportsToday: number;
  };
  const issueAcc = new Map<string, Acc>();
  for (const row of issues ?? []) {
    if (row.nothing_to_report) continue;
    const email = String(row.reporter_email).toLowerCase();
    const cur = issueAcc.get(email) ?? {
      byProduct: {},
      lastIssueAt: null,
      reportsThisWeek: 0,
      reportsToday: 0,
    };
    const product = String(row.product || "unknown");
    cur.byProduct[product] = (cur.byProduct[product] ?? 0) + 1;
    const created = String(row.created_at);
    if (!cur.lastIssueAt || created > cur.lastIssueAt) cur.lastIssueAt = created;
    if (created >= `${weekStart}T00:00:00.000-05:00`) cur.reportsThisWeek += 1;
    const dayEt = new Date(created).toLocaleDateString("en-CA", {
      timeZone: "America/New_York",
    });
    if (dayEt === today) cur.reportsToday += 1;
    issueAcc.set(email, cur);
  }

  const checkinByEmail = new Map<string, { at: string; response: string }>();
  for (const row of checkins ?? []) {
    const email = String(row.email).toLowerCase();
    if (checkinByEmail.has(email)) continue;
    checkinByEmail.set(email, {
      at: String(row.created_at),
      response: String(row.response),
    });
  }

  const lastPrompt = new Map<string, { at: string; stage: string }>();
  const promptsWeek = new Map<string, number>();
  for (const row of prompts ?? []) {
    const email = String(row.email).toLowerCase();
    if (!lastPrompt.has(email)) {
      lastPrompt.set(email, { at: String(row.created_at), stage: String(row.stage) });
    }
    if (String(row.et_date) >= weekStart) {
      promptsWeek.set(email, (promptsWeek.get(email) ?? 0) + 1);
    }
  }

  const echoConnect = new Map<string, number>();
  const echoRecord = new Map<string, number>();
  const lastEvent = new Map<string, string>();
  for (const row of events ?? []) {
    const email = emailByUser.get(String(row.user_id));
    if (!email) continue;
    const ev = String(row.event);
    if (ev === "connect.succeeded") {
      echoConnect.set(email, (echoConnect.get(email) ?? 0) + 1);
    }
    if (ev === "record.submitted") {
      echoRecord.set(email, (echoRecord.get(email) ?? 0) + 1);
    }
    const created = String(row.created_at);
    const prev = lastEvent.get(email);
    if (!prev || created > prev) lastEvent.set(email, created);
  }

  const surfaceCounts = new Map<string, Map<string, number>>();
  const lastView = new Map<string, string>();
  for (const row of views ?? []) {
    const email = emailByUser.get(String(row.user_id));
    if (!email) continue;
    const key = `${row.surface}|${row.feature ?? ""}`;
    const m = surfaceCounts.get(email) ?? new Map();
    m.set(key, (m.get(key) ?? 0) + 1);
    surfaceCounts.set(email, m);
    const created = String(row.created_at);
    const prev = lastView.get(email);
    if (!prev || created > prev) lastView.set(email, created);
  }

  const momentsCount = new Map<string, number>();
  const lastMoment = new Map<string, string>();
  for (const row of moments ?? []) {
    const email = emailByUser.get(String(row.owner_id));
    if (!email) continue;
    momentsCount.set(email, (momentsCount.get(email) ?? 0) + 1);
    const at = String(row.recorded_at);
    const prev = lastMoment.get(email);
    if (!prev || at > prev) lastMoment.set(email, at);
  }

  const lastDesktop = new Map<string, string>();
  for (const row of desktop ?? []) {
    const email =
      emailByUser.get(String(row.user_id)) ||
      (row.user_email ? String(row.user_email).toLowerCase() : null);
    if (!email) continue;
    const at = row.exchanged_at || row.authenticated_at;
    if (!at) continue;
    const prev = lastDesktop.get(email);
    if (!prev || String(at) > prev) lastDesktop.set(email, String(at));
  }

  const subByUser = new Map(
    (subs ?? []).map((s) => [String(s.user_id), String(s.status)]),
  );

  const out: TesterEngagement[] = [];
  for (const t of base) {
    const uid = userIdByEmail.get(t.email) ?? null;
    const surfaces = surfaceCounts.get(t.email);
    const topSurfaces7d = surfaces ?
      [...surfaces.entries()]
        .map(([k, views]) => {
          const [surface, feature] = k.split("|");
          return { surface, feature: feature || null, views };
        })
        .sort((a, b) => b.views - a.views)
        .slice(0, 5)
    : [];

    const checkin = checkinByEmail.get(t.email);
    const promptMeta = lastPrompt.get(t.email);
    const issueMeta = issueAcc.get(t.email);
    const lastActiveAt = maxIso([
      lastEvent.get(t.email),
      lastView.get(t.email),
      lastMoment.get(t.email),
      lastDesktop.get(t.email),
      issueMeta?.lastIssueAt,
      checkin?.at,
      promptMeta?.at,
    ]);

    out.push({
      requestId: t.requestId,
      email: t.email,
      name: t.name,
      userId: uid,
      programStartsAt: t.programStartsAt,
      programEndsAt: t.programEndsAt,
      discontinuedAt: t.discontinuedAt,
      testWindows: t.testWindows,
      reportCount: t.reportCount,
      openCount: t.openCount,
      reportsByProduct: issueMeta?.byProduct ?? {},
      reportsThisWeek: issueMeta?.reportsThisWeek ?? 0,
      reportsToday: issueMeta?.reportsToday ?? 0,
      lastPromptAt: promptMeta?.at ?? null,
      lastPromptStage: promptMeta?.stage ?? null,
      promptsThisWeek: promptsWeek.get(t.email) ?? 0,
      lastCheckinAt: checkin?.at ?? null,
      lastCheckinResponse: checkin?.response ?? null,
      lastActiveAt,
      echoConnects7d: echoConnect.get(t.email) ?? 0,
      echoRecords7d: echoRecord.get(t.email) ?? 0,
      moments7d: momentsCount.get(t.email) ?? 0,
      topSurfaces7d,
      subscriptionStatus: uid ? subByUser.get(uid) ?? null : null,
    });
  }

  return out;
}

/** Link signed-in user to beta_tester_profiles by email. */
export async function stitchTesterUserId(input: {
  email: string;
  userId: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const email = input.email.trim().toLowerCase();
  if (!email || !input.userId) return;

  const { data: existing } = await admin
    .from("beta_tester_profiles")
    .select("id, user_id")
    .eq("email", email)
    .maybeSingle();

  if (existing?.id) {
    if (existing.user_id === input.userId) return;
    await admin
      .from("beta_tester_profiles")
      .update({ user_id: input.userId, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
    return;
  }

  // Only create a thin profile if they have an accepted beta request
  const { data: req } = await admin
    .from("beta_code_requests")
    .select("id, name")
    .eq("email", email)
    .eq("status", "accepted")
    .maybeSingle();
  if (!req) return;

  await admin.from("beta_tester_profiles").upsert(
    {
      email,
      name: (req.name as string | null) ?? null,
      user_id: input.userId,
      beta_request_id: String(req.id),
      test_windows: [],
      updated_at: new Date().toISOString(),
    },
    { onConflict: "email" },
  );
}
