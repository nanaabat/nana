import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { normalizeCommandName } from "@/lib/analytics/allowed-events";
import { ACTIVE_SUBSCRIPTION_STATUSES } from "@/types/billing";

export type AccessKind = "stripe" | "complimentary" | "trial" | "unknown";

export type SubscriberActivenessRow = {
  userId: string;
  email: string | null;
  handle: string | null;
  status: string;
  accessKind: AccessKind;
  product: string | null;
  periodEnd: string | null;
  lastActiveAt: string | null;
  events7d: number;
  moments7d: number;
  connects7d: number;
  records7d: number;
  topCommands7d: { command: string; count: number }[];
  eventBreakdown7d: Record<string, number>;
};

export type SubscriberActivenessSummary = {
  active_total: number;
  paying_stripe: number;
  complimentary: number;
  trialing: number;
  top_commands_7d: { command: string; count: number }[];
  subscribers: SubscriberActivenessRow[];
};

function maxIso(dates: (string | null | undefined)[]): string | null {
  let best: string | null = null;
  for (const d of dates) {
    if (!d) continue;
    if (!best || d > best) best = d;
  }
  return best;
}

function accessKindFor(row: {
  status: string;
  stripe_subscription_id: string | null;
  complimentary: boolean | null;
}): AccessKind {
  if (row.status === "trialing") return "trial";
  if (row.complimentary) return "complimentary";
  if (row.stripe_subscription_id) return "stripe";
  // Active without Stripe id is treated as complimentary / waived access.
  if (row.status === "active") return "complimentary";
  return "unknown";
}

function bumpCommand(
  bag: Map<string, number>,
  raw: unknown,
  by = 1,
): void {
  const cmd = normalizeCommandName(raw);
  if (!cmd) return;
  bag.set(cmd, (bag.get(cmd) ?? 0) + by);
}

function topFromBag(bag: Map<string, number>, limit = 12): { command: string; count: number }[] {
  return [...bag.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([command, count]) => ({ command, count }));
}

type SubRow = {
  user_id: string;
  status: string;
  stripe_subscription_id: string | null;
  current_period_end: string | null;
  product: string | null;
  invite_code_id: string | null;
  invite_codes?:
    | { complimentary?: boolean }
    | { complimentary?: boolean }[]
    | null;
};

/** All active / trialing subscribers with 7d activeness + Rhino command usage. */
export async function fetchSubscriberActiveness(): Promise<SubscriberActivenessSummary | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  let rows: SubRow[] = [];
  let error: { message: string } | null = null;

  const withInvite = await admin
    .from("user_subscriptions")
    .select(
      "user_id, status, stripe_subscription_id, current_period_end, product, invite_code_id, invite_codes(complimentary)",
    )
    .in("status", [...ACTIVE_SUBSCRIPTION_STATUSES])
    .order("updated_at", { ascending: false })
    .limit(200);

  if (
    withInvite.error &&
    /invite_codes|relationship|Could not find/i.test(withInvite.error.message)
  ) {
    const fallback = await admin
      .from("user_subscriptions")
      .select(
        "user_id, status, stripe_subscription_id, current_period_end, product, invite_code_id",
      )
      .in("status", [...ACTIVE_SUBSCRIPTION_STATUSES])
      .order("updated_at", { ascending: false })
      .limit(200);
    rows = (fallback.data ?? []) as SubRow[];
    error = fallback.error;
  } else {
    rows = (withInvite.data ?? []) as SubRow[];
    error = withInvite.error;
  }

  if (error) {
    if (/user_subscriptions|relation|does not exist/i.test(error.message)) {
      return {
        active_total: 0,
        paying_stripe: 0,
        complimentary: 0,
        trialing: 0,
        top_commands_7d: [],
        subscribers: [],
      };
    }
    console.error("[subscriber-activeness]", error.message);
    return null;
  }

  const userIds = rows.map((r) => String(r.user_id));
  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const empty = <T,>(v: T) => Promise.resolve({ data: v });

  const [{ data: events }, { data: views }, { data: moments }, { data: profiles }] =
    await Promise.all([
      userIds.length
        ? admin
            .from("analytics_events")
            .select("user_id, event, props, created_at")
            .in("user_id", userIds)
            .gte("created_at", since7d)
            .limit(10000)
        : empty(
            [] as {
              user_id: string;
              event: string;
              props: Record<string, unknown> | null;
              created_at: string;
            }[],
          ),
      userIds.length
        ? admin
            .from("app_page_views")
            .select("user_id, created_at")
            .in("user_id", userIds)
            .gte("created_at", since7d)
            .limit(8000)
        : empty([] as { user_id: string; created_at: string }[]),
      userIds.length
        ? admin
            .from("ooo_moments")
            .select("owner_id, command, recorded_at")
            .in("owner_id", userIds)
            .gte("recorded_at", since7d)
            .limit(8000)
        : empty(
            [] as { owner_id: string; command: string | null; recorded_at: string }[],
          ),
      userIds.length
        ? admin.from("esi_profiles").select("user_id, handle").in("user_id", userIds)
        : empty([] as { user_id: string; handle: string | null }[]),
    ]);

  const handleByUser = new Map(
    (profiles ?? []).map((p) => [String(p.user_id), p.handle ? String(p.handle) : null]),
  );

  const emailByUser = new Map<string, string | null>();
  await Promise.all(
    userIds.map(async (uid) => {
      try {
        const { data } = await admin.auth.admin.getUserById(uid);
        emailByUser.set(uid, data.user?.email?.toLowerCase() ?? null);
      } catch {
        emailByUser.set(uid, null);
      }
    }),
  );

  type Acc = {
    events7d: number;
    connects7d: number;
    records7d: number;
    lastEvent: string | null;
    breakdown: Record<string, number>;
    commands: Map<string, number>;
  };
  const byUser = new Map<string, Acc>();
  const ensure = (uid: string): Acc => {
    let cur = byUser.get(uid);
    if (!cur) {
      cur = {
        events7d: 0,
        connects7d: 0,
        records7d: 0,
        lastEvent: null,
        breakdown: {},
        commands: new Map(),
      };
      byUser.set(uid, cur);
    }
    return cur;
  };

  for (const row of events ?? []) {
    const uid = String(row.user_id);
    const cur = ensure(uid);
    const ev = String(row.event);
    cur.events7d += 1;
    cur.breakdown[ev] = (cur.breakdown[ev] ?? 0) + 1;
    if (ev === "connect.succeeded") cur.connects7d += 1;
    if (ev === "record.submitted") cur.records7d += 1;
    const created = String(row.created_at);
    if (!cur.lastEvent || created > cur.lastEvent) cur.lastEvent = created;

    const props = (row.props ?? {}) as Record<string, unknown>;
    if (ev === "command.used") {
      // Fallback source when moments are missing for a user.
      bumpCommand(cur.commands, props.command);
    }
  }

  const lastView = new Map<string, string>();
  for (const row of views ?? []) {
    const uid = String(row.user_id);
    const created = String(row.created_at);
    const prev = lastView.get(uid);
    if (!prev || created > prev) lastView.set(uid, created);
  }

  const momentsCount = new Map<string, number>();
  const lastMoment = new Map<string, string>();
  const momentCommandsByUser = new Map<string, Map<string, number>>();
  for (const row of moments ?? []) {
    const uid = String(row.owner_id);
    momentsCount.set(uid, (momentsCount.get(uid) ?? 0) + 1);
    const at = String(row.recorded_at);
    const prev = lastMoment.get(uid);
    if (!prev || at > prev) lastMoment.set(uid, at);
    const bag = momentCommandsByUser.get(uid) ?? new Map();
    bumpCommand(bag, row.command);
    momentCommandsByUser.set(uid, bag);
  }

  // Prefer moment commands (1 per capture). Fall back to command.used when moments empty.
  for (const [uid, bag] of momentCommandsByUser) {
    if (bag.size === 0) continue;
    const cur = ensure(uid);
    cur.commands = bag;
  }

  const globalCommands = new Map<string, number>();
  let paying_stripe = 0;
  let complimentary = 0;
  let trialing = 0;

  const subscribers: SubscriberActivenessRow[] = rows.map((raw) => {
    const uid = String(raw.user_id);
    const inviteRaw = raw.invite_codes ?? null;
    const invite = Array.isArray(inviteRaw) ? inviteRaw[0] : inviteRaw;
    const complimentaryFlag = Boolean(invite?.complimentary);
    const kind = accessKindFor({
      status: String(raw.status),
      stripe_subscription_id: (raw.stripe_subscription_id as string | null) ?? null,
      complimentary: complimentaryFlag,
    });
    if (kind === "stripe") paying_stripe += 1;
    else if (kind === "complimentary") complimentary += 1;
    else if (kind === "trial") trialing += 1;

    const acc = byUser.get(uid);
    for (const [cmd, n] of acc?.commands ?? []) {
      globalCommands.set(cmd, (globalCommands.get(cmd) ?? 0) + n);
    }

    return {
      userId: uid,
      email: emailByUser.get(uid) ?? null,
      handle: handleByUser.get(uid) ?? null,
      status: String(raw.status),
      accessKind: kind,
      product: raw.product != null ? String(raw.product) : null,
      periodEnd: raw.current_period_end != null ? String(raw.current_period_end) : null,
      lastActiveAt: maxIso([acc?.lastEvent, lastView.get(uid), lastMoment.get(uid)]),
      events7d: acc?.events7d ?? 0,
      moments7d: momentsCount.get(uid) ?? 0,
      connects7d: acc?.connects7d ?? 0,
      records7d: acc?.records7d ?? 0,
      topCommands7d: topFromBag(acc?.commands ?? new Map(), 10),
      eventBreakdown7d: acc?.breakdown ?? {},
    };
  });

  subscribers.sort((a, b) => {
    const aAt = a.lastActiveAt ?? "";
    const bAt = b.lastActiveAt ?? "";
    return bAt.localeCompare(aAt);
  });

  return {
    active_total: subscribers.length,
    paying_stripe,
    complimentary,
    trialing,
    top_commands_7d: topFromBag(globalCommands, 20),
    subscribers,
  };
}
