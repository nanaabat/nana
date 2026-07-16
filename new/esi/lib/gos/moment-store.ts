/**
 * GOS moments — intentional CAD sheet Seals (append-only).
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { validateGosChunkCoverage } from "@/lib/gos/chunk";
import { assertSha256Hex, extensionFromFilename, normalizeGosSheetKey } from "@/lib/gos/sheet-key";
import { gosAssertPiecesPresent } from "@/lib/gos/piece-store";
import {
  GOS_HASH_ALGO,
  GOS_MODE_SHEET_FILE,
  type GosChunkRef,
  type GosMoment,
  type GosSheetManifest,
} from "@/lib/gos/types";

function gosMomentsMissing(msg: string): boolean {
  return /gos_moments|relation .* does not exist|schema cache|PGRST/i.test(msg);
}

function rowToMoment(row: Record<string, unknown>): GosMoment {
  const manifest = row.manifest as GosSheetManifest;
  return {
    id: String(row.id),
    vault_id: String(row.vault_id),
    created_by: String(row.created_by),
    parent_moment_id: row.parent_moment_id != null ? String(row.parent_moment_id) : null,
    label: String(row.label || ""),
    sheet_key: String(row.sheet_key || ""),
    mode: GOS_MODE_SHEET_FILE,
    manifest,
    created_at: String(row.created_at || ""),
  };
}

export function buildGosSheetManifest(input: {
  sheet_key: string;
  original_filename: string;
  total_size: number;
  chunk_size: number | null;
  file_blob_hash: string;
  chunks: GosChunkRef[];
}): GosSheetManifest {
  const sheet_key = normalizeGosSheetKey(input.sheet_key);
  const original_filename = String(input.original_filename || "").trim() || sheet_key;
  const file_blob_hash = assertSha256Hex(input.file_blob_hash);
  const total_size = Number(input.total_size);
  validateGosChunkCoverage(total_size, input.chunks);
  for (const c of input.chunks) {
    assertSha256Hex(c.blob_hash);
  }
  return {
    schema: "gos_sheet_manifest_v1",
    sheet_key,
    original_filename,
    ext: extensionFromFilename(original_filename),
    total_size,
    chunk_size: input.chunk_size,
    hash_algo: GOS_HASH_ALGO,
    file_blob_hash,
    chunks: [...input.chunks].sort((a, b) => a.index - b.index),
  };
}

export async function createGosMoment(params: {
  vaultId: string;
  ownerUserId: string;
  label: string;
  parentMomentId?: string | null;
  manifest: GosSheetManifest;
}): Promise<GosMoment> {
  const label = String(params.label || "").trim();
  if (!label) throw new Error("label is required");
  if (label.length > 500) throw new Error("label is too long");

  const manifest = buildGosSheetManifest(params.manifest);
  await gosAssertPiecesPresent({
    ownerUserId: params.ownerUserId,
    chunks: manifest.chunks,
  });

  if (params.parentMomentId) {
    const parent = await getGosMomentById({
      momentId: params.parentMomentId,
      vaultId: params.vaultId,
      ownerUserId: params.ownerUserId,
    });
    if (!parent) throw new Error("parent_moment_id not found in this vault");
  }

  const supabase = await createSupabaseServerClient();
  const id = crypto.randomUUID();
  const { data, error } = await supabase
    .from("gos_moments")
    .insert({
      id,
      vault_id: params.vaultId,
      created_by: params.ownerUserId,
      parent_moment_id: params.parentMomentId || null,
      label,
      sheet_key: manifest.sheet_key,
      mode: GOS_MODE_SHEET_FILE,
      manifest,
    })
    .select("id, vault_id, created_by, parent_moment_id, label, sheet_key, mode, manifest, created_at")
    .single();

  if (error) {
    const msg = String(error.message || "");
    if (gosMomentsMissing(msg)) {
      throw new Error(
        "GOS moments schema not available. Apply migration gos_moments before sealing."
      );
    }
    throw new Error(msg);
  }
  return rowToMoment(data as Record<string, unknown>);
}

export async function listGosMoments(params: {
  vaultId: string;
  ownerUserId: string;
  sheetKey?: string | null;
  limit?: number;
}): Promise<GosMoment[]> {
  const supabase = await createSupabaseServerClient();
  const limit = Math.min(Math.max(Number(params.limit) || 50, 1), 200);
  let q = supabase
    .from("gos_moments")
    .select("id, vault_id, created_by, parent_moment_id, label, sheet_key, mode, manifest, created_at")
    .eq("vault_id", params.vaultId)
    .eq("created_by", params.ownerUserId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (params.sheetKey) {
    q = q.eq("sheet_key", normalizeGosSheetKey(params.sheetKey));
  }
  const { data, error } = await q;
  if (error) {
    const msg = String(error.message || "");
    if (gosMomentsMissing(msg)) return [];
    throw new Error(msg);
  }
  return (data ?? []).map((row) => rowToMoment(row as Record<string, unknown>));
}

export async function getGosMomentById(params: {
  momentId: string;
  vaultId: string;
  ownerUserId: string;
}): Promise<GosMoment | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("gos_moments")
    .select("id, vault_id, created_by, parent_moment_id, label, sheet_key, mode, manifest, created_at")
    .eq("id", params.momentId)
    .eq("vault_id", params.vaultId)
    .eq("created_by", params.ownerUserId)
    .maybeSingle();
  if (error) {
    const msg = String(error.message || "");
    if (gosMomentsMissing(msg)) return null;
    throw new Error(msg);
  }
  if (!data) return null;
  return rowToMoment(data as Record<string, unknown>);
}

export async function getGosHeadMoment(params: {
  vaultId: string;
  ownerUserId: string;
  sheetKey: string;
}): Promise<GosMoment | null> {
  const list = await listGosMoments({
    vaultId: params.vaultId,
    ownerUserId: params.ownerUserId,
    sheetKey: params.sheetKey,
    limit: 1,
  });
  return list[0] ?? null;
}
