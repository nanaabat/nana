import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { listAcceptedTestersWithReportCounts } from "@/lib/db/beta-tester-profiles";
import { normalizeCommandName } from "@/lib/analytics/allowed-events";
import { isSubscriptionRowActive } from "@/lib/billing/require-subscription";
import { etWeekStart } from "@/lib/issues/et-time";
import type { TestWindow } from "@/lib/beta/join-beta-program";
import type { SubscriptionStatus } from "@/types/billing";

const PRODUCT_SURFACES = new Set(["echo", "inum", "orwrd", "mist"]);
const WEB_SURFACES = new Set([
  "dashboard",
  "studio",
  "vaults",
  "vault",
  "pulse",
  "billing",
  "settings",
  "beta_lounge",
  "beta",
  "pricing",
  "checkout",
]);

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
  /** @deprecated use productUsage7d.echo — kept for older UI */
  echoConnects7d: number;
  echoRecords7d: number;
  moments7d: number;
  topSurfaces7d: { surface: string; feature: string | null; views: number }[];
  subscriptionStatus: string | null;
  /** Website + product page views in 7d */
  webViews7d: number;
  productViews7d: Record<string, number>;
  /** What they use most (ranked labels) */
  lovesMost: string[];
  /** Echo / Rhino event breakdown 7d */
  echoEvents7d: Record<string, number>;
  /** Top Rhino / host commands in 7d (from moments + command.used) */
  topCommands7d: { command: string; count: number }[];
  /** stripe | complimentary | trial | none */
  accessKind: "stripe" | "complimentary" | "trial" | "none";
  /** Memory / process saved */
  vaultCount: number;
  commitCount: number;
  storageBytes: number;
  lastMemoryAt: string | null;
  memorySaving: boolean;
  momentsAllTime: number;
  /** Community */
  loungeThreads: number;
  loungeReplies: number;
  /** Signed in identity linked? */
  identityLinked: boolean;
  /** Care funnel */
  careStage: "unlinked" | "silent" | "prompted" | "reporting" | "engaged";
  nextAction:
    | "nudge_sign_in"
    | "send_prompt"
    | "send_checkin"
    | "none";
  /** Hours: scheduled windows this week vs self-reported minutes (7d) */
  scheduledWindowsPerWeek: number;
  hoursLoggedMinutes7d: number;
  hoursLoggedDays7d: number;
};

function maxIso(dates: (string | null | undefined)[]): string | null {
  let best: string | null = null;
  for (const d of dates) {
    if (!d) continue;
    if (!best || d > best) best = d;
  }
  return best;
}

function emptyEngagement(
  t: Awaited<ReturnType<typeof listAcceptedTestersWithReportCounts>>[number],
): TesterEngagement {
  return {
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
    webViews7d: 0,
    productViews7d: {},
    lovesMost: [],
    echoEvents7d: {},
    topCommands7d: [],
    accessKind: "none",
    vaultCount: 0,
    commitCount: 0,
    storageBytes: 0,
    lastMemoryAt: null,
    memorySaving: false,
    momentsAllTime: 0,
    loungeThreads: 0,
    loungeReplies: 0,
    identityLinked: false,
    careStage: "unlinked",
    nextAction: "nudge_sign_in",
    scheduledWindowsPerWeek: t.testWindows?.length ?? 0,
    hoursLoggedMinutes7d: 0,
    hoursLoggedDays7d: 0,
  };
}

export async function listTesterEngagement(limit = 300): Promise<TesterEngagement[]> {
  const cached = await loadEngagementSnapshots(limit);
  if (cached) return cached;

  const live = await computeTesterEngagementLive(limit);
  await saveEngagementSnapshots(live);
  return live;
}

/** Force recompute + upsert snapshots (cron / admin refresh). */
export async function refreshAllEngagementSnapshots(
  limit = 300,
): Promise<{ count: number }> {
  const live = await computeTesterEngagementLive(limit);
  await saveEngagementSnapshots(live);
  return { count: live.length };
}

export async function invalidateEngagementSnapshot(email: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  await admin
    .from("beta_engagement_snapshots")
    .delete()
    .eq("email", email.trim().toLowerCase());
}

const SNAPSHOT_TTL_MS = 10 * 60 * 1000;

async function loadEngagementSnapshots(
  limit: number,
): Promise<TesterEngagement[] | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await admin
    .from("beta_engagement_snapshots")
    .select("email, payload, refreshed_at")
    .order("refreshed_at", { ascending: false })
    .limit(limit);
  if (error || !data?.length) return null;

  const cutoff = Date.now() - SNAPSHOT_TTL_MS;
  const fresh = data.filter((r) => new Date(String(r.refreshed_at)).getTime() >= cutoff);
  if (fresh.length < Math.min(data.length, 1)) return null;
  // Require majority freshness so we don't mix stale + empty.
  if (fresh.length < data.length * 0.8) return null;

  return fresh.map((r) => r.payload as TesterEngagement);
}

async function saveEngagementSnapshots(rows: TesterEngagement[]): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin || !rows.length) return;
  const now = new Date().toISOString();
  const upserts = rows.map((t) => ({
    email: t.email,
    payload: t,
    refreshed_at: now,
  }));
  // Chunk to avoid payload limits
  for (let i = 0; i < upserts.length; i += 100) {
    const chunk = upserts.slice(i, i + 100);
    const { error } = await admin
      .from("beta_engagement_snapshots")
      .upsert(chunk, { onConflict: "email" });
    if (error && !/beta_engagement_snapshots|does not exist/i.test(error.message)) {
      console.error("[beta_engagement_snapshots]", error.message);
    }
  }
}

async function computeTesterEngagementLive(limit = 300): Promise<TesterEngagement[]> {
  const admin = createSupabaseServiceRoleClient();
  const base = await listAcceptedTestersWithReportCounts(limit);
  if (!admin || !base.length) return base.map(emptyEngagement);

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

  const emptyUser = <T,>(v: T) => Promise.resolve({ data: v });

  const [
    { data: issues },
    { data: checkins },
    { data: prompts },
    { data: events },
    { data: views },
    { data: moments },
    { data: momentsAll },
    { data: desktop },
    { data: subs },
    { data: projects },
    { data: loungeThreads },
    { data: loungeReplies },
    { data: hoursLogs },
  ] = await Promise.all([
    admin
      .from("program_issues")
      .select("reporter_email, product, nothing_to_report, created_at")
      .in("reporter_email", emails)
      .limit(5000),
    admin
      .from("program_checkins")
      .select("email, response, created_at")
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
    userIds.length
      ? admin
          .from("analytics_events")
          .select("user_id, event, created_at")
          .in("user_id", userIds)
          .gte("created_at", since7d)
          .limit(8000)
      : emptyUser([] as { user_id: string; event: string; created_at: string }[]),
    userIds.length
      ? admin
          .from("app_page_views")
          .select("user_id, surface, feature, path, created_at")
          .in("user_id", userIds)
          .gte("created_at", since7d)
          .limit(8000)
      : emptyUser(
          [] as {
            user_id: string;
            surface: string;
            feature: string | null;
            path: string | null;
            created_at: string;
          }[],
        ),
    userIds.length
      ? admin
          .from("ooo_moments")
          .select("owner_id, command, recorded_at")
          .in("owner_id", userIds)
          .gte("recorded_at", since7d)
          .limit(5000)
      : emptyUser(
          [] as { owner_id: string; command: string | null; recorded_at: string }[],
        ),
    userIds.length
      ? admin
          .from("ooo_moments")
          .select("owner_id")
          .in("owner_id", userIds)
          .limit(8000)
      : emptyUser([] as { owner_id: string }[]),
    userIds.length
      ? admin
          .from("desktop_auth_requests")
          .select("user_id, user_email, exchanged_at, authenticated_at")
          .in("user_id", userIds)
          .order("exchanged_at", { ascending: false })
          .limit(500)
      : emptyUser(
          [] as {
            user_id: string;
            user_email: string | null;
            exchanged_at: string | null;
            authenticated_at: string | null;
          }[],
        ),
    userIds.length
      ? admin
          .from("user_subscriptions")
          .select("user_id, status, stripe_subscription_id, current_period_end")
          .in("user_id", userIds)
      : emptyUser(
          [] as {
            user_id: string;
            status: string;
            stripe_subscription_id: string | null;
            current_period_end: string | null;
          }[],
        ),
    userIds.length
      ? admin
          .from("projects")
          .select("owner_id, state_count, storage_bytes, last_state_at")
          .in("owner_id", userIds)
          .limit(3000)
      : emptyUser(
          [] as {
            owner_id: string;
            state_count: number | null;
            storage_bytes: number | null;
            last_state_at: string | null;
          }[],
        ),
    admin
      .from("beta_lounge_threads")
      .select("author_email, created_at")
      .in("author_email", emails)
      .limit(3000),
    admin
      .from("beta_lounge_replies")
      .select("author_email, created_at")
      .in("author_email", emails)
      .limit(5000),
    admin
      .from("program_hours_logs")
      .select("email, et_date, minutes_tested")
      .in("email", emails)
      .gte("et_date", since7d.slice(0, 10))
      .limit(3000),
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

  const echoEvents = new Map<string, Record<string, number>>();
  const commandCounts = new Map<string, Map<string, number>>();
  const lastEvent = new Map<string, string>();
  const bumpCmd = (email: string, raw: unknown) => {
    const cmd = normalizeCommandName(raw);
    if (!cmd) return;
    const m = commandCounts.get(email) ?? new Map();
    m.set(cmd, (m.get(cmd) ?? 0) + 1);
    commandCounts.set(email, m);
  };
  for (const row of events ?? []) {
    const email = emailByUser.get(String(row.user_id));
    if (!email) continue;
    const ev = String(row.event);
    const bag = echoEvents.get(email) ?? {};
    bag[ev] = (bag[ev] ?? 0) + 1;
    echoEvents.set(email, bag);
    const created = String(row.created_at);
    const prev = lastEvent.get(email);
    if (!prev || created > prev) lastEvent.set(email, created);
  }

  const surfaceCounts = new Map<string, Map<string, number>>();
  const productViews = new Map<string, Record<string, number>>();
  const webViews = new Map<string, number>();
  const lastView = new Map<string, string>();
  for (const row of views ?? []) {
    const email = emailByUser.get(String(row.user_id));
    if (!email) continue;
    const surface = String(row.surface || "other");
    const feature = row.feature ? String(row.feature) : null;
    const key = `${surface}|${feature ?? ""}`;
    const m = surfaceCounts.get(email) ?? new Map();
    m.set(key, (m.get(key) ?? 0) + 1);
    surfaceCounts.set(email, m);

    if (PRODUCT_SURFACES.has(surface)) {
      const pv = productViews.get(email) ?? {};
      pv[surface] = (pv[surface] ?? 0) + 1;
      productViews.set(email, pv);
    }
    if (WEB_SURFACES.has(surface) || PRODUCT_SURFACES.has(surface)) {
      webViews.set(email, (webViews.get(email) ?? 0) + 1);
    }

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
    bumpCmd(email, row.command);
  }

  const momentsAllCount = new Map<string, number>();
  for (const row of momentsAll ?? []) {
    const email = emailByUser.get(String(row.owner_id));
    if (!email) continue;
    momentsAllCount.set(email, (momentsAllCount.get(email) ?? 0) + 1);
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
    (subs ?? []).map((s) => [
      String(s.user_id),
      {
        status: String(s.status),
        stripe: Boolean(s.stripe_subscription_id),
        currentPeriodEnd:
          s.current_period_end != null ? String(s.current_period_end) : null,
        active: isSubscriptionRowActive({
          status: s.status as SubscriptionStatus,
          stripe_subscription_id: s.stripe_subscription_id
            ? String(s.stripe_subscription_id)
            : null,
          current_period_end:
            s.current_period_end != null ? String(s.current_period_end) : null,
        }),
      },
    ]),
  );

  type Mem = {
    vaults: number;
    commits: number;
    bytes: number;
    lastAt: string | null;
  };
  const memory = new Map<string, Mem>();
  for (const row of projects ?? []) {
    const email = emailByUser.get(String(row.owner_id));
    if (!email) continue;
    const cur = memory.get(email) ?? { vaults: 0, commits: 0, bytes: 0, lastAt: null };
    cur.vaults += 1;
    cur.commits += Number(row.state_count ?? 0);
    cur.bytes += Number(row.storage_bytes ?? 0);
    const last = row.last_state_at ? String(row.last_state_at) : null;
    if (last && (!cur.lastAt || last > cur.lastAt)) cur.lastAt = last;
    memory.set(email, cur);
  }

  const threadsByEmail = new Map<string, number>();
  for (const row of loungeThreads ?? []) {
    const email = String(row.author_email).toLowerCase();
    threadsByEmail.set(email, (threadsByEmail.get(email) ?? 0) + 1);
  }
  const repliesByEmail = new Map<string, number>();
  for (const row of loungeReplies ?? []) {
    const email = String(row.author_email).toLowerCase();
    repliesByEmail.set(email, (repliesByEmail.get(email) ?? 0) + 1);
  }

  const hoursMinutes = new Map<string, number>();
  const hoursDays = new Map<string, number>();
  for (const row of hoursLogs ?? []) {
    const email = String(row.email).toLowerCase();
    hoursMinutes.set(
      email,
      (hoursMinutes.get(email) ?? 0) + Number(row.minutes_tested ?? 0),
    );
    hoursDays.set(email, (hoursDays.get(email) ?? 0) + 1);
  }

  const out: TesterEngagement[] = [];
  for (const t of base) {
    const uid = userIdByEmail.get(t.email) ?? null;
    const surfaces = surfaceCounts.get(t.email);
    const topSurfaces7d = surfaces
      ? [...surfaces.entries()]
          .map(([k, views]) => {
            const [surface, feature] = k.split("|");
            return { surface, feature: feature || null, views };
          })
          .sort((a, b) => b.views - a.views)
          .slice(0, 8)
      : [];

    const checkin = checkinByEmail.get(t.email);
    const promptMeta = lastPrompt.get(t.email);
    const issueMeta = issueAcc.get(t.email);
    const mem = memory.get(t.email);
    const echoBag = echoEvents.get(t.email) ?? {};
    const pv = productViews.get(t.email) ?? {};
    const topCommands7d = [...(commandCounts.get(t.email) ?? new Map()).entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([command, count]) => ({ command, count }));
    const subMeta = uid ? subByUser.get(uid) : undefined;
    let accessKind: TesterEngagement["accessKind"] = "none";
    if (subMeta?.active && subMeta.status === "trialing") accessKind = "trial";
    else if (subMeta?.active && subMeta.stripe) accessKind = "stripe";
    else if (subMeta?.active) accessKind = "complimentary";

    // Rank what they "love" / use most: product views + echo events + report products + top surfaces
    const loveScores = new Map<string, number>();
    for (const [p, n] of Object.entries(pv)) {
      loveScores.set(p, (loveScores.get(p) ?? 0) + n * 3);
    }
    for (const [p, n] of Object.entries(issueMeta?.byProduct ?? {})) {
      if (PRODUCT_SURFACES.has(p) || p === "system" || p === "network") {
        loveScores.set(p, (loveScores.get(p) ?? 0) + n * 2);
      }
    }
    for (const s of topSurfaces7d.slice(0, 5)) {
      const label = s.feature ? `${s.surface}/${s.feature}` : s.surface;
      loveScores.set(label, (loveScores.get(label) ?? 0) + s.views);
    }
    if ((echoBag["record.submitted"] ?? 0) > 0) {
      loveScores.set("echo/record", (loveScores.get("echo/record") ?? 0) + echoBag["record.submitted"]! * 4);
    }
    if ((echoBag["connect.succeeded"] ?? 0) > 0) {
      loveScores.set("echo/connect", (loveScores.get("echo/connect") ?? 0) + echoBag["connect.succeeded"]! * 2);
    }
    const lovesMost = [...loveScores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([k]) => k);

    const lastActiveAt = maxIso([
      lastEvent.get(t.email),
      lastView.get(t.email),
      lastMoment.get(t.email),
      lastDesktop.get(t.email),
      mem?.lastAt,
      issueMeta?.lastIssueAt,
      checkin?.at,
      promptMeta?.at,
    ]);

    const moments7d = momentsCount.get(t.email) ?? 0;
    const momentsAllTime = momentsAllCount.get(t.email) ?? 0;
    const memorySaving = Boolean(
      (mem?.commits ?? 0) > 0 || (mem?.bytes ?? 0) > 0 || momentsAllTime > 0,
    );

    const identityLinked = Boolean(uid);
    const promptsThisWeek = promptsWeek.get(t.email) ?? 0;
    const reportsThisWeek = issueMeta?.reportsThisWeek ?? 0;
    let careStage: TesterEngagement["careStage"] = "unlinked";
    let nextAction: TesterEngagement["nextAction"] = "nudge_sign_in";
    if (t.discontinuedAt) {
      careStage = "silent";
      nextAction = "none";
    } else if (!identityLinked) {
      careStage = "unlinked";
      nextAction = "nudge_sign_in";
    } else if (
      memorySaving ||
      (webViews.get(t.email) ?? 0) > 0 ||
      Object.keys(pv).length > 0
    ) {
      careStage = "engaged";
      nextAction = reportsThisWeek ? "none" : "send_prompt";
    } else if (reportsThisWeek > 0 || checkin) {
      careStage = "reporting";
      nextAction = "none";
    } else if (promptsThisWeek > 0 || promptMeta) {
      careStage = "prompted";
      nextAction = "send_checkin";
    } else {
      careStage = "silent";
      nextAction = "send_prompt";
    }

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
      reportsThisWeek,
      reportsToday: issueMeta?.reportsToday ?? 0,
      lastPromptAt: promptMeta?.at ?? null,
      lastPromptStage: promptMeta?.stage ?? null,
      promptsThisWeek,
      lastCheckinAt: checkin?.at ?? null,
      lastCheckinResponse: checkin?.response ?? null,
      lastActiveAt,
      echoConnects7d: echoBag["connect.succeeded"] ?? 0,
      echoRecords7d: echoBag["record.submitted"] ?? 0,
      moments7d,
      topSurfaces7d,
      subscriptionStatus: subMeta?.status ?? null,
      webViews7d: webViews.get(t.email) ?? 0,
      productViews7d: pv,
      lovesMost,
      echoEvents7d: echoBag,
      topCommands7d,
      accessKind,
      vaultCount: mem?.vaults ?? 0,
      commitCount: mem?.commits ?? 0,
      storageBytes: mem?.bytes ?? 0,
      lastMemoryAt: mem?.lastAt ?? null,
      memorySaving,
      momentsAllTime,
      loungeThreads: threadsByEmail.get(t.email) ?? 0,
      loungeReplies: repliesByEmail.get(t.email) ?? 0,
      identityLinked,
      careStage,
      nextAction,
      scheduledWindowsPerWeek: t.testWindows?.length ?? 0,
      hoursLoggedMinutes7d: hoursMinutes.get(t.email) ?? 0,
      hoursLoggedDays7d: hoursDays.get(t.email) ?? 0,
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
    // Never re-link an already-stitched profile to a different auth user.
    if (existing.user_id) {
      if (existing.user_id !== input.userId) {
        console.warn(
          "[beta-engagement] stitch skipped: profile already linked to another user",
          email,
        );
      }
      return;
    }
    await admin
      .from("beta_tester_profiles")
      .update({ user_id: input.userId, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
    return;
  }

  const { data: req } = await admin
    .from("beta_code_requests")
    .select("id, name, discontinued_at")
    .eq("email", email)
    .eq("status", "accepted")
    .is("discontinued_at", null)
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
