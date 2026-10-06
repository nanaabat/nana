import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { mirrorMomentToChronicle } from "@/lib/db/ooo-chronicle-bridge";
import type { OooMoment, OooTimelineLane } from "@/types/ooo-moment";

const MOMENT_SELECT =
  "id, vault_id, record_id, timeline_id, label, actor, command, branch_label, recorded_at, host_tool, sheet_key";
const MOMENT_SELECT_LEGACY =
  "id, vault_id, record_id, timeline_id, label, actor, command, branch_label, recorded_at";

function momentSheetMissing(message: string): boolean {
  return /host_tool|sheet_key|column|schema cache/i.test(message);
}

/**
 * Vault-scoped moment reads and writes are authorized by the route
 * (`requireCadVaultLink`), not by RLS. Dood hosts present a device lease with
 * no Supabase session, so the RLS client is anonymous for them and would drop
 * every write and hide every read. Prefer the service role when configured.
 */
async function vaultClient(): Promise<SupabaseClient> {
  return createSupabaseServiceRoleClient() ?? (await createSupabaseServerClient());
}

/** Postgres 42P01 / PostgREST schema-cache miss: table not migrated yet. */
function isMissingRelation(message: string): boolean {
  return /does not exist|schema cache/i.test(message) && /relation|table|ooo_moments/i.test(message);
}

export async function upsertOooMoment(input: {
  user_id: string;
  vault_id: string;
  record_id: string;
  timeline_id?: string;
  label?: string | null;
  actor?: string | null;
  command?: string | null;
  branch_label?: string | null;
  recorded_at?: string;
  host_tool?: string | null;
  sheet_key?: string | null;
  filename?: string | null;
}): Promise<void> {
  const supabase = await vaultClient();
  const timelineId = input.timeline_id ?? "tl_main";
  const sheetKey = (input.sheet_key || input.filename || "").trim() || null;
  const hostTool = input.host_tool?.trim() || null;
  const recordedAt = input.recorded_at ?? new Date().toISOString();

  const base = {
    vault_id: input.vault_id,
    record_id: input.record_id,
    timeline_id: timelineId,
    label: input.label ?? null,
    actor: input.actor ?? null,
    command: input.command ?? null,
    branch_label: input.branch_label ?? null,
    owner_id: input.user_id,
    recorded_at: recordedAt,
  };
  const withSheet: Record<string, unknown> = { ...base };
  if (hostTool) withSheet.host_tool = hostTool;
  if (sheetKey) withSheet.sheet_key = sheetKey;

  let { error } = await supabase.from("ooo_moments").upsert(withSheet, {
    onConflict: "vault_id,record_id",
  });
  if (error && momentSheetMissing(error.message)) {
    ({ error } = await supabase.from("ooo_moments").upsert(base, {
      onConflict: "vault_id,record_id",
    }));
  }

  if (error) {
    // Only a missing table is tolerated; an RLS violation must surface (it was
    // silently swallowed before because the message names the table too).
    if (isMissingRelation(error.message)) return;
    throw new Error(error.message);
  }

  const moment: OooMoment = {
    id: "",
    vault_id: input.vault_id,
    record_id: input.record_id,
    timeline_id: timelineId,
    label: input.label ?? null,
    actor: input.actor ?? null,
    command: input.command ?? null,
    branch_label: input.branch_label ?? null,
    recorded_at: recordedAt,
    host_tool: hostTool,
    sheet_key: sheetKey,
    filename: sheetKey,
  };

  try {
    await mirrorMomentToChronicle({ userId: input.user_id, vaultId: input.vault_id, moment });
  } catch {
    /* chronicle mirror must not break Rhino capture */
  }

  if (input.branch_label) {
    await supabase.from("ooo_timeline_lanes").upsert(
      {
        vault_id: input.vault_id,
        timeline_id: timelineId,
        label: input.branch_label,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "vault_id,timeline_id" }
    );
  }
}

export async function listOooMoments(
  vaultId: string,
  timelineId?: string,
  client?: SupabaseClient,
): Promise<OooMoment[]> {
  const supabase = client ?? (await vaultClient());
  let select = MOMENT_SELECT;
  let q = supabase
    .from("ooo_moments")
    .select(select)
    .eq("vault_id", vaultId)
    .order("recorded_at", { ascending: true }).order("id", { ascending: true });

  if (timelineId) q = q.eq("timeline_id", timelineId);

  let { data, error } = await q.range(0, 499);
  if (error && momentSheetMissing(error.message)) {
    select = MOMENT_SELECT_LEGACY;
    q = supabase
      .from("ooo_moments")
      .select(select)
      .eq("vault_id", vaultId)
      .order("recorded_at", { ascending: true }).order("id", { ascending: true });
    if (timelineId) q = q.eq("timeline_id", timelineId);
    ({ data, error } = await q.range(0, 499));
  }
  if (error) {
    if (isMissingRelation(error.message)) return [];
    throw new Error(error.message);
  }

  const rows = [...(data ?? [])] as unknown as Array<Record<string, unknown>>;
  for (let offset = rows.length; offset > 0 && offset % 500 === 0; offset += 500) {
    const page = await q.range(offset, offset + 499);
    if (page.error) throw new Error(page.error.message);
    rows.push(...((page.data ?? []) as unknown as Array<Record<string, unknown>>));
    if ((page.data?.length ?? 0) < 500) break;
  }
  return rows.map((row) => {
    const sheet = row.sheet_key != null ? String(row.sheet_key) : null;
    return {
      id: String(row.id),
      vault_id: String(row.vault_id),
      record_id: String(row.record_id),
      timeline_id: String(row.timeline_id ?? "tl_main"),
      label: row.label != null ? String(row.label) : null,
      actor: row.actor != null ? String(row.actor) : null,
      command: row.command != null ? String(row.command) : null,
      branch_label: row.branch_label != null ? String(row.branch_label) : null,
      recorded_at: String(row.recorded_at),
      host_tool: row.host_tool != null ? String(row.host_tool) : null,
      sheet_key: sheet,
      filename: sheet,
    };
  });
}

export async function listOooLanes(vaultId: string): Promise<OooTimelineLane[]> {
  const supabase = await vaultClient();
  const { data, error } = await supabase
    .from("ooo_timeline_lanes")
    .select("vault_id, timeline_id, label")
    .eq("vault_id", vaultId);

  if (error || !data) return [];
  return data.map((row) => ({
    vault_id: String(row.vault_id),
    timeline_id: String(row.timeline_id),
    label: String(row.label),
  }));
}

/** Echo dashboard card: the user's most recent moment across all vaults. */
export async function getLatestOooMomentForUser(
  userId: string
): Promise<{ recorded_at: string; label: string | null; command: string | null } | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_moments")
    .select("recorded_at, label, command")
    .eq("owner_id", userId)
    .order("recorded_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  return {
    recorded_at: String(data.recorded_at),
    label: data.label != null ? String(data.label) : null,
    command: data.command != null ? String(data.command) : null,
  };
}

/** Pulse: count moments per day for a user (Rhino live capture). */
export async function countOooMomentsByDayForUser(
  userId: string,
  startIso: string,
  endIso: string
): Promise<Map<string, number>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_moments")
    .select("recorded_at")
    .eq("owner_id", userId)
    .gte("recorded_at", `${startIso}T00:00:00.000Z`)
    .lte("recorded_at", `${endIso}T23:59:59.999Z`);

  if (error || !data) return new Map();

  const counts = new Map<string, number>();
  for (const row of data) {
    const day = String(row.recorded_at).slice(0, 10);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return counts;
}
