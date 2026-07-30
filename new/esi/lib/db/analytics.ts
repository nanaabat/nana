import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

const BLOCKED_PROP_KEYS = new Set([
  "mesh",
  "geometry",
  "record_body",
  "pool_bytes",
  "entities",
  "configuration",
]);

function sanitizeProps(props: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props)) {
    const key = k.toLowerCase();
    if (BLOCKED_PROP_KEYS.has(key)) continue;
    if (typeof v === "string" && v.length > 2048) continue;
    out[k] = v;
  }
  return out;
}

export type AnalyticsEventInput = {
  user_id: string;
  event: string;
  props?: Record<string, unknown>;
  cohort_id?: string | null;
  invite_code_id?: string | null;
  subscription_status?: string | null;
  connector?: string | null;
};

export async function insertAnalyticsEvent(input: AnalyticsEventInput): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("analytics_events").insert({
    user_id: input.user_id,
    event: input.event.slice(0, 128),
    props: sanitizeProps(input.props ?? {}),
    cohort_id: input.cohort_id ?? null,
    invite_code_id: input.invite_code_id ?? null,
    subscription_status: input.subscription_status ?? null,
    connector: input.connector ?? null,
  });

  if (error) {
    if (/analytics_events|relation|does not exist/i.test(error.message)) return;
    throw new Error(error.message);
  }
}

/** Server/webhook path bypasses RLS when no user session (Stripe webhooks). */
export async function insertAnalyticsEventAdmin(input: AnalyticsEventInput): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    await insertAnalyticsEvent(input);
    return;
  }

  const { error } = await admin.from("analytics_events").insert({
    user_id: input.user_id,
    event: input.event.slice(0, 128),
    props: sanitizeProps(input.props ?? {}),
    cohort_id: input.cohort_id ?? null,
    invite_code_id: input.invite_code_id ?? null,
    subscription_status: input.subscription_status ?? null,
    connector: input.connector ?? null,
  });

  if (error) {
    if (/analytics_events|relation|does not exist/i.test(error.message)) return;
    throw new Error(error.message);
  }
}

export type BetaMetricsSummary = {
  /** Stripe-backed active/trialing seats (excludes complimentary / waived). */
  paying_active: number;
  /** Active/trialing without a Stripe subscription id (complimentary / waived). */
  complimentary_active: number;
  /** All active + trialing seats. */
  active_total: number;
  gross_mrr_usd: number;
  canceled_last_30d: number;
  events_last_7d: Record<string, number>;
};

export async function fetchBetaMetricsSummary(): Promise<BetaMetricsSummary | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data: activeRows } = await admin
    .from("user_subscriptions")
    .select("stripe_subscription_id, status")
    .in("status", ["active", "trialing"])
    .limit(500);

  let paying = 0;
  let complimentary = 0;
  for (const row of activeRows ?? []) {
    if (row.stripe_subscription_id) paying += 1;
    else complimentary += 1;
  }

  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();
  const { count: canceledCount } = await admin
    .from("user_subscriptions")
    .select("*", { count: "exact", head: true })
    .eq("status", "canceled")
    .gte("canceled_at", thirtyDaysAgo);

  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const { data: recentEvents } = await admin
    .from("analytics_events")
    .select("event")
    .gte("created_at", sevenDaysAgo)
    .limit(5000);

  const events_last_7d: Record<string, number> = {};
  for (const row of recentEvents ?? []) {
    const e = String(row.event);
    events_last_7d[e] = (events_last_7d[e] ?? 0) + 1;
  }

  return {
    paying_active: paying,
    complimentary_active: complimentary,
    active_total: paying + complimentary,
    gross_mrr_usd: paying * 20,
    canceled_last_30d: canceledCount ?? 0,
    events_last_7d,
  };
}
