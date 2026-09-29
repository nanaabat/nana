/**
 * Persist and query Mnem burns (no mesh bytes).
 */

import {
  echoMomentDedupeKey,
  isBillableEchoMoment,
  planMnemBurnFromAnalyticsEvent,
} from "@/lib/billing/mnem-burn-map";
import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import type { SupabaseClient } from "@supabase/supabase-js";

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
  dedupeKey?: string | null;
  createdAt?: string | null;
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

function burnClient(): Promise<SupabaseClient> | SupabaseClient {
  return createSupabaseServiceRoleClient() ?? createSupabaseServerClient();
}

function burnRow(input: MnemBurnInput, includeDedupe = true): Record<string, unknown> {
  const mnems = Math.max(1, Math.min(100_000, Math.floor(input.mnems ?? 1)));
  const props = sanitizeBurnProps(input.props);
  const dedupeKey = input.dedupeKey?.trim() || null;
  if (dedupeKey) props.dedupe_key = dedupeKey;
  const row: Record<string, unknown> = {
    user_id: input.userId,
    project_id: input.projectId ?? null,
    channel: input.channel,
    kind: input.kind,
    mnems,
    source_event: input.sourceEvent ?? null,
    props,
  };
  if (includeDedupe) row.dedupe_key = dedupeKey;
  if (input.createdAt) row.created_at = input.createdAt;
  return row;
}

export async function recordMnemBurn(input: MnemBurnInput): Promise<void> {
  const db = await burnClient();
  let row = burnRow(input);
  let { error } = await db.from("esi_mnem_burns").insert(row);
  if (error && /dedupe_key|schema cache|column/i.test(error.message)) {
    row = burnRow(input, false);
    ({ error } = await db.from("esi_mnem_burns").insert(row));
  }
  if (error && /foreign key|projects/i.test(error.message)) {
    ({ error } = await db.from("esi_mnem_burns").insert({ ...row, project_id: null }));
  }
  if (!error || /duplicate|unique/i.test(error.message)) return;
  if (/schema cache|PGRST205|relation|does not exist/i.test(error.message)) {
    // Table exists in Postgres but PostgREST has not reloaded its schema cache
    // (self-hosted stack, DDL via psql). Ops: run scripts/apply-aws-pgrst-reload-schema.mjs.
    console.error("[mnem-burns] esi_mnem_burns not visible to PostgREST; reload schema cache", error.message);
    return;
  }
  console.error("[mnem-burns] insert failed", error.message);
}

/** Map analytics / host events onto Mnem burns. */
export async function recordMnemBurnFromAnalyticsEvent(params: {
  userId: string;
  email?: string | null;
  event: string;
  props?: Record<string, unknown>;
}): Promise<void> {
  const burn = planMnemBurnFromAnalyticsEvent(params.event, params.props);
  if (!burn) return;
  const { decideOnDemandBurn } = await import("@/lib/db/on-demand-limits");
  const gate = await decideOnDemandBurn({
    userId: params.userId,
    email: params.email,
    channel: burn.channel,
    mnems: burn.mnems,
  });
  if (!gate.allowed) return;
  await recordMnemBurn({
    userId: params.userId,
    projectId: burn.projectId,
    channel: burn.channel,
    kind: burn.kind,
    mnems: burn.mnems,
    sourceEvent: burn.sourceEvent,
    props: burn.props,
    dedupeKey: burn.dedupeKey,
  });
}

export async function recordEchoMomentBurns(input: {
  userId: string;
  email?: string | null;
  projectId?: string | null;
  moments: { recordId: string; happenedAt?: string | null; projectId?: string | null }[];
}): Promise<number> {
  const db = await burnClient();
  const { data: existing } = await db
    .from("esi_mnem_burns")
    .select("dedupe_key")
    .eq("user_id", input.userId)
    .not("dedupe_key", "is", null)
    .limit(20_000);
  const seen = new Set(
    (existing ?? [])
      .map((row) => String(row.dedupe_key || "").trim())
      .filter(Boolean),
  );
  const { onDemandBurnContext } = await import("@/lib/db/on-demand-limits");
  const { evaluateOnDemandBurn } = await import("@/lib/billing/on-demand-spend");
  const ctx = await onDemandBurnContext(input.userId, input.email);
  let echoUsed = ctx.echoUsed;
  let orwdUsed = ctx.orwdUsed;
  let recorded = 0;
  for (const moment of input.moments) {
    if (!isBillableEchoMoment({ clientEventId: moment.recordId, eventKind: "action" })) continue;
    const dedupeKey = echoMomentDedupeKey(moment.recordId);
    if (seen.has(dedupeKey)) continue;
    if (ctx.ready) {
      const decision = evaluateOnDemandBurn({
        echoUsed,
        orwdUsed,
        echoIncluded: ctx.echoIncluded,
        orwdIncluded: ctx.orwdIncluded,
        unlimited: ctx.unlimited,
        limit: ctx.limit,
        channel: "echo",
        mnems: 1,
        billedOnDemandCents: ctx.billedOnDemandCents,
      });
      if (!decision.allowed) continue;
    }
    seen.add(dedupeKey);
    await recordMnemBurn({
      userId: input.userId,
      projectId: moment.projectId ?? input.projectId,
      channel: "echo",
      kind: "materialize",
      sourceEvent: "record.submitted",
      dedupeKey,
      createdAt: moment.happenedAt,
      props: { record_id: moment.recordId },
    });
    echoUsed += 1;
    recorded += 1;
  }
  return recorded;
}

type ReconcileMoment = { recordId: string; happenedAt: string | null; projectId: string | null };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isMissingRelation(message: string): boolean {
  return /relation|does not exist|schema cache/i.test(message);
}

/** Chronicle rows the user actually performed (Rhino history sync). */
async function loadChronicleMoments(db: SupabaseClient, userId: string): Promise<ReconcileMoment[]> {
  const { data, error } = await db
    .from("ooo_events")
    .select("project_id, client_event_id, event_kind, happened_at")
    .eq("actor_user_id", userId)
    .eq("event_kind", "action")
    .order("happened_at", { ascending: true })
    .limit(5000);
  if (error) {
    if (!isMissingRelation(error.message)) {
      console.error("[mnem-burns] reconcile ooo_events failed", error.message);
    }
    return [];
  }
  return (data ?? []).map((row) => ({
    recordId: String(row.client_event_id || ""),
    happenedAt: typeof row.happened_at === "string" ? row.happened_at : null,
    projectId: typeof row.project_id === "string" ? row.project_id : null,
  }));
}

/**
 * Rhino moments that reached Esi through the CAD moment route but never made it
 * into the chronicle (link race, mirror failure). Same dedupe key, so a moment
 * that later lands in ooo_events is still counted once.
 */
async function loadVaultMoments(db: SupabaseClient, userId: string): Promise<ReconcileMoment[]> {
  const { data, error } = await db
    .from("ooo_moments")
    .select("vault_id, record_id, recorded_at")
    .eq("owner_id", userId)
    .order("recorded_at", { ascending: true })
    .limit(5000);
  if (error) {
    if (!isMissingRelation(error.message)) {
      console.error("[mnem-burns] reconcile ooo_moments failed", error.message);
    }
    return [];
  }
  const rows = data ?? [];
  const vaultIds = [...new Set(rows.map((row) => String(row.vault_id || "")).filter(Boolean))];
  const projectByVault = new Map<string, string>();
  if (vaultIds.length > 0) {
    const { data: links } = await db
      .from("ooo_vault_links")
      .select("vault_id, esi_project_id")
      .in("vault_id", vaultIds.slice(0, 500));
    for (const link of links ?? []) {
      const projectId = String(link.esi_project_id || "");
      if (UUID_RE.test(projectId)) projectByVault.set(String(link.vault_id), projectId);
    }
  }
  return rows.map((row) => ({
    recordId: String(row.record_id || ""),
    happenedAt: typeof row.recorded_at === "string" ? row.recorded_at : null,
    projectId: projectByVault.get(String(row.vault_id || "")) ?? null,
  }));
}

/** Backfill old OOO actions onto the same profile meter. */
export async function reconcileEchoMomentBurns(userId: string): Promise<void> {
  const db = await burnClient();
  const [chronicle, vault] = await Promise.all([
    loadChronicleMoments(db, userId),
    loadVaultMoments(db, userId),
  ]);
  const byRecord = new Map<string, ReconcileMoment>();
  for (const moment of [...chronicle, ...vault]) {
    const id = moment.recordId.trim();
    if (!id) continue;
    const prev = byRecord.get(id);
    if (!prev) {
      byRecord.set(id, moment);
      continue;
    }
    if (!prev.projectId && moment.projectId) prev.projectId = moment.projectId;
    if (!prev.happenedAt && moment.happenedAt) prev.happenedAt = moment.happenedAt;
  }
  if (byRecord.size === 0) return;
  await recordEchoMomentBurns({ userId, moments: [...byRecord.values()] });
}

function periodStartIso(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export async function sumMnemBurnsForUser(
  userId: string,
  sinceIso?: string
): Promise<MnemPeriodTotals> {
  const since = sinceIso ?? periodStartIso();
  const supabase = await burnClient();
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
  const supabase = await burnClient();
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
