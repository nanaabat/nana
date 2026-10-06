import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { listOooMoments, upsertOooMoment } from "@/lib/db/ooo-moments";
import {
  deriveSealsFromMoments,
  isSealMoment,
  resolveSpanFromMoments,
} from "@/lib/ooo/echo-seals";
import type {
  EchoSeal,
  EchoSealKind,
  EchoSealPinStatus,
  EchoSealPromise,
} from "@/types/ooo-echo-seal";

function rowToSeal(row: Record<string, unknown>): EchoSeal {
  const kind = String(row.kind ?? "manual") as EchoSealKind;
  return {
    id: String(row.id),
    vault_id: String(row.vault_id),
    tip_record_id: String(row.tip_record_id),
    timeline_id: String(row.timeline_id ?? "tl_main"),
    sheet_id: row.sheet_id != null ? String(row.sheet_id) : null,
    sheet_path: row.sheet_path != null ? String(row.sheet_path) : null,
    name: String(row.name),
    kind,
    promise: String(row.promise ?? "named_tip") as EchoSealPromise,
    span_from_record_id:
      row.span_from_record_id != null ? String(row.span_from_record_id) : null,
    span_to_record_id: String(row.span_to_record_id ?? row.tip_record_id),
    pin_requested: Boolean(row.pin_requested ?? true),
    pin_status: String(row.pin_status ?? "requested") as EchoSealPinStatus,
    core_marker_id: row.core_marker_id != null ? String(row.core_marker_id) : null,
    note: row.note != null ? String(row.note) : null,
    actor: row.actor != null ? String(row.actor) : null,
    owner_id: row.owner_id != null ? String(row.owner_id) : null,
    dismissed_at: row.dismissed_at != null ? String(row.dismissed_at) : null,
    promoted_from_kind:
      row.promoted_from_kind != null ? String(row.promoted_from_kind) : null,
    sealed_at: String(row.sealed_at),
    updated_at: String(row.updated_at ?? row.sealed_at),
    auto: kind === "crash" || kind === "nudge" || kind === "session",
    record_id: String(row.tip_record_id),
  };
}

/**
 * Seal reads are authorized by the caller (vault link ownership via
 * `requireCadVaultLink` / `listVaultLinksForUser`), not by RLS. Dood hosts
 * authenticate with a device lease (no Supabase cookie session), so the RLS
 * client sees nothing for them; use the service role when it is configured.
 */
async function sealReadClient() {
  return createSupabaseServiceRoleClient() ?? (await createSupabaseServerClient());
}

export async function listEchoSeals(
  vaultId: string,
  opts?: { includeDismissed?: boolean; sheetId?: string }
): Promise<EchoSeal[]> {
  const supabase = await sealReadClient();
  let q = supabase
    .from("ooo_echo_seals")
    .select("*")
    .eq("vault_id", vaultId)
    .order("sealed_at", { ascending: false });

  if (!opts?.includeDismissed) q = q.is("dismissed_at", null);
  if (opts?.sheetId) q = q.eq("sheet_id", opts.sheetId);

  const { data, error } = await q.limit(500);
  if (error) {
    if (/ooo_echo_seals|relation|does not exist/i.test(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((row) => rowToSeal(row as Record<string, unknown>));
}

export async function getEchoSealById(id: string): Promise<EchoSeal | null> {
  const supabase = await sealReadClient();
  const { data, error } = await supabase
    .from("ooo_echo_seals")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return rowToSeal(data as Record<string, unknown>);
}

export async function getEchoSealByTip(
  vaultId: string,
  tipRecordId: string
): Promise<EchoSeal | null> {
  const supabase = await sealReadClient();
  const { data, error } = await supabase
    .from("ooo_echo_seals")
    .select("*")
    .eq("vault_id", vaultId)
    .eq("tip_record_id", tipRecordId)
    .is("dismissed_at", null)
    .maybeSingle();
  if (error || !data) return null;
  return rowToSeal(data as Record<string, unknown>);
}

export type UpsertEchoSealInput = {
  user_id: string;
  vault_id: string;
  tip_record_id: string;
  timeline_id?: string;
  sheet_id?: string | null;
  sheet_path?: string | null;
  name: string;
  kind?: EchoSealKind;
  promise?: EchoSealPromise;
  span_from_record_id?: string | null;
  span_to_record_id?: string;
  pin_requested?: boolean;
  pin_status?: EchoSealPinStatus;
  core_marker_id?: string | null;
  note?: string | null;
  actor?: string | null;
  mirror_moment?: boolean;
};

/** Upsert active Seal on tip; also mirrors [seal] moment for Chronicle. */
export async function upsertEchoSeal(input: UpsertEchoSealInput): Promise<EchoSeal> {
  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? supabase;

  const timelineId = input.timeline_id ?? "tl_main";
  const kind = input.kind ?? "manual";
  const promise = input.promise ?? "named_tip";
  const tip = input.tip_record_id.trim();
  const name = input.name.trim().slice(0, 80);
  if (!tip || !name) throw new Error("tip_record_id and name required");

  let spanFrom = input.span_from_record_id ?? null;
  if (spanFrom === undefined || spanFrom === null) {
    const moments = await listOooMoments(input.vault_id, timelineId);
    const span = resolveSpanFromMoments(moments, tip, timelineId);
    spanFrom = span.from_record_id;
  }

  const payload = {
    vault_id: input.vault_id,
    tip_record_id: tip,
    timeline_id: timelineId,
    sheet_id: input.sheet_id ?? null,
    sheet_path: input.sheet_path ?? null,
    name,
    kind,
    promise,
    span_from_record_id: spanFrom,
    span_to_record_id: input.span_to_record_id ?? tip,
    pin_requested: input.pin_requested ?? true,
    pin_status: input.pin_status ?? "requested",
    core_marker_id: input.core_marker_id ?? null,
    note: input.note ?? null,
    actor: input.actor ?? null,
    owner_id: input.user_id,
    dismissed_at: null,
    updated_at: new Date().toISOString(),
    sealed_at: new Date().toISOString(),
  };

  const existing = await getEchoSealByTip(input.vault_id, tip);
  let row: Record<string, unknown> | null = null;

  if (existing) {
    const { data, error } = await client
      .from("ooo_echo_seals")
      .update({
        ...payload,
        sealed_at: existing.sealed_at,
        promoted_from_kind: existing.promoted_from_kind,
      })
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    row = data as Record<string, unknown>;
  } else {
    const { data, error } = await client
      .from("ooo_echo_seals")
      .insert(payload)
      .select("*")
      .single();
    if (error) {
      if (/ooo_echo_seals|relation|does not exist/i.test(error.message)) {
        throw new Error("Seal table missing; apply migration 20260721140000_ooo_echo_seals");
      }
      throw new Error(error.message);
    }
    row = data as Record<string, unknown>;
  }

  if (input.mirror_moment !== false) {
    const { sheetKeyFromSeal } = await import("@/lib/ooo/chronicle-backup");
    const sheetKey = sheetKeyFromSeal(input.sheet_id, input.sheet_path);
    await upsertOooMoment({
      user_id: input.user_id,
      vault_id: input.vault_id,
      record_id: tip,
      timeline_id: timelineId,
      label: `[seal] ${name}`,
      actor: input.actor ?? null,
      command: "OooSeal",
      branch_label: null,
      sheet_key: sheetKey,
      filename: sheetKey,
    }).catch(() => {});
  }

  return rowToSeal(row!);
}

export async function patchEchoSeal(
  id: string,
  userId: string,
  patch: {
    name?: string;
    note?: string | null;
    kind?: EchoSealKind;
    promote?: boolean;
    dismiss?: boolean;
    pin_status?: EchoSealPinStatus;
    core_marker_id?: string | null;
  }
): Promise<EchoSeal> {
  const existing = await getEchoSealById(id);
  if (!existing) throw new Error("Seal not found");

  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseServiceRoleClient();
  const client = admin ?? supabase;

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.name != null) {
    const n = patch.name.trim().slice(0, 80);
    if (!n) throw new Error("name cannot be empty");
    updates.name = n;
  }
  if (patch.note !== undefined) updates.note = patch.note;
  if (patch.pin_status) updates.pin_status = patch.pin_status;
  if (patch.core_marker_id !== undefined) updates.core_marker_id = patch.core_marker_id;

  if (patch.promote) {
    updates.kind = "manual";
    updates.promoted_from_kind = existing.kind;
    updates.promise = "named_tip";
  } else if (patch.kind) {
    updates.kind = patch.kind;
  }

  if (patch.dismiss) {
    updates.dismissed_at = new Date().toISOString();
  }

  const { data, error } = await client
    .from("ooo_echo_seals")
    .update(updates)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw new Error(error.message);

  const seal = rowToSeal(data as Record<string, unknown>);
  if (patch.name && !patch.dismiss) {
    await upsertOooMoment({
      user_id: userId,
      vault_id: seal.vault_id,
      record_id: seal.tip_record_id,
      timeline_id: seal.timeline_id,
      label: `[seal] ${seal.name}`,
      actor: seal.actor,
      command: "OooSeal",
    }).catch(() => {});
  }
  return seal;
}

/** Backfill Seals from [seal] moments when the table is empty for a vault. */
export async function backfillSealsFromMoments(
  userId: string,
  vaultId: string
): Promise<number> {
  const existing = await listEchoSeals(vaultId, { includeDismissed: true });
  if (existing.length > 0) return 0;

  const moments = await listOooMoments(vaultId);
  const derived = deriveSealsFromMoments(moments);
  let n = 0;
  for (const d of derived) {
    const kind: EchoSealKind = d.auto ? "crash" : "manual";
    try {
      await upsertEchoSeal({
        user_id: userId,
        vault_id: vaultId,
        tip_record_id: d.record_id,
        timeline_id: d.timeline_id,
        name: d.name,
        kind,
        promise: kind === "crash" ? "last_synced_tip" : "named_tip",
        pin_status: "esi_only",
        mirror_moment: false,
      });
      n++;
    } catch {
      /* skip */
    }
  }
  return n;
}

export function countActiveSeals(seals: EchoSeal[]): number {
  return seals.filter((s) => !s.dismissed_at).length;
}

export { isSealMoment };
