/**
 * Persist and query Mnem burns (no mesh bytes).
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  MNEMS_PER_BRANCH,
  MNEMS_PER_MATERIALIZE,
  MNEMS_PER_SUGGEST,
} from "@/lib/billing/mnem-allowance";

export type MnemChannel = "echo" | "orwd";
export type MnemKind = "materialize" | "suggest" | "branch";

export type MnemBurnInput = {
  userId: string;
  projectId?: string | null;
  channel: MnemChannel;
  kind: MnemKind;
  mnems?: number;
  sourceEvent?: string | null;
  props?: Record<string, unknown>;
};

export type MnemPeriodTotals = {
  echoUsed: number;
  orwdUsed: number;
  totalUsed: number;
};

export type MnemBurnDay = {
  date: string;
  echo: number;
  orwd: number;
  count: number;
};

function sanitizeBurnProps(props: Record<string, unknown> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!props) return out;
  for (const [k, v] of Object.entries(props)) {
    const key = k.toLowerCase();
    if (key.includes("mesh") || key.includes("geometry") || key.includes("configuration")) continue;
    if (typeof v === "string" && v.length > 512) continue;
    if (typeof v === "number" || typeof v === "boolean" || typeof v === "string") out[k] = v;
  }
  return out;
}

export async function recordMnemBurn(input: MnemBurnInput): Promise<void> {
  const mnems = Math.max(1, Math.min(100_000, Math.floor(input.mnems ?? 1)));
  const row = {
    user_id: input.userId,
    project_id: input.projectId ?? null,
    channel: input.channel,
    kind: input.kind,
    mnems,
    source_event: input.sourceEvent ?? null,
    props: sanitizeBurnProps(input.props),
  };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("esi_mnem_burns").insert(row);
  if (!error) return;
  if (/esi_mnem_burns|relation|does not exist|schema cache/i.test(error.message)) {
    const admin = createSupabaseServiceRoleClient();
    if (!admin) return;
    await admin.from("esi_mnem_burns").insert(row);
    return;
  }
  console.error("[mnem-burns] insert failed", error.message);
}

/** Map analytics / host events onto Mnem burns. */
export async function recordMnemBurnFromAnalyticsEvent(params: {
  userId: string;
  event: string;
  props?: Record<string, unknown>;
}): Promise<void> {
  const event = params.event;
  const props = params.props ?? {};
  const projectId =
    typeof props.project_id === "string"
      ? props.project_id
      : typeof props.vault_id === "string"
        ? props.vault_id
        : null;

  if (event === "land.completed" || event === "share.landed") {
    const fetched =
      typeof props.pool_bytes_fetched === "number" && Number.isFinite(props.pool_bytes_fetched)
        ? Math.max(0, props.pool_bytes_fetched)
        : null;
    const mnems =
      fetched != null && fetched > 0
        ? Math.max(1, Math.ceil(fetched / (256 * 1024)))
        : MNEMS_PER_MATERIALIZE;
    await recordMnemBurn({
      userId: params.userId,
      projectId,
      channel: "echo",
      kind: "materialize",
      mnems,
      sourceEvent: event,
      props: { pool_bytes_fetched: fetched },
    });
    return;
  }

  if (event === "orwd.suggest" || event === "orwd.suggest.completed") {
    await recordMnemBurn({
      userId: params.userId,
      projectId,
      channel: "orwd",
      kind: "suggest",
      mnems: MNEMS_PER_SUGGEST,
      sourceEvent: event,
    });
    return;
  }

  if (event === "echo.knife" || event === "branch.forked" || event === "orwd.explore") {
    await recordMnemBurn({
      userId: params.userId,
      projectId,
      channel: "orwd",
      kind: "branch",
      mnems: MNEMS_PER_BRANCH,
      sourceEvent: event,
    });
  }
}

function periodStartIso(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export async function sumMnemBurnsForUser(
  userId: string,
  sinceIso?: string
): Promise<MnemPeriodTotals> {
  const since = sinceIso ?? periodStartIso();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("esi_mnem_burns")
    .select("channel, mnems")
    .eq("user_id", userId)
    .gte("created_at", since)
    .limit(20_000);

  if (error) {
    if (/esi_mnem_burns|relation|does not exist/i.test(error.message)) {
      return { echoUsed: 0, orwdUsed: 0, totalUsed: 0 };
    }
    console.error("[mnem-burns] sum failed", error.message);
    return { echoUsed: 0, orwdUsed: 0, totalUsed: 0 };
  }

  let echoUsed = 0;
  let orwdUsed = 0;
  for (const row of data ?? []) {
    const n = Number(row.mnems) || 0;
    if (row.channel === "echo") echoUsed += n;
    else if (row.channel === "orwd") orwdUsed += n;
  }
  return { echoUsed, orwdUsed, totalUsed: echoUsed + orwdUsed };
}

/** Day buckets for pride heatmap / Usage chart (UTC dates). */
export async function listMnemBurnDaysForUser(
  userId: string,
  opts?: { sinceIso?: string; untilIso?: string }
): Promise<MnemBurnDay[]> {
  const supabase = await createSupabaseServerClient();
  let q = supabase
    .from("esi_mnem_burns")
    .select("channel, mnems, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(50_000);
  if (opts?.sinceIso) q = q.gte("created_at", opts.sinceIso);
  if (opts?.untilIso) q = q.lte("created_at", opts.untilIso);

  const { data, error } = await q;
  if (error) {
    if (/esi_mnem_burns|relation|does not exist/i.test(error.message)) return [];
    console.error("[mnem-burns] days failed", error.message);
    return [];
  }

  const byDay = new Map<string, { echo: number; orwd: number }>();
  for (const row of data ?? []) {
    const created = String(row.created_at || "");
    const date = created.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const cur = byDay.get(date) ?? { echo: 0, orwd: 0 };
    const n = Number(row.mnems) || 0;
    if (row.channel === "echo") cur.echo += n;
    else if (row.channel === "orwd") cur.orwd += n;
    byDay.set(date, cur);
  }

  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({
      date,
      echo: v.echo,
      orwd: v.orwd,
      count: v.echo + v.orwd,
    }));
}
