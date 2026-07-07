/**
 * CAS-level preview reuse: one derived raster per (owner, primary sha256, generator).
 * Multiple state_files rows may reference the same storage_path when bytes match.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export const PREVIEW_GENERATOR_PRIMARY_PNG = "worker-primary-png-v1";

export type CasPreviewDerivativeRow = {
  id: string;
  preview_storage_path: string;
  mime_type: string;
  byte_size: number;
  width: number | null;
  height: number | null;
};

export async function findPreviewDerivativeForSource(
  supabase: SupabaseClient,
  ownerUserId: string,
  sourceSha256: string,
  generatorKey: string
): Promise<CasPreviewDerivativeRow | null> {
  const sha = String(sourceSha256 || "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(sha)) return null;
  const { data, error } = await supabase.from("cas_preview_derivatives")
    .select("id, preview_storage_path, mime_type, byte_size, width, height")
    .eq("owner_user_id", ownerUserId)
    .eq("source_sha256", sha)
    .eq("generator_key", generatorKey)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as Record<string, unknown>;
  const id = String(row.id ?? "");
  const preview_storage_path = String(row.preview_storage_path ?? "").trim();
  if (!id || !preview_storage_path) return null;
  return {
    id,
    preview_storage_path,
    mime_type: String(row.mime_type ?? "image/png"),
    byte_size: Number(row.byte_size ?? 0),
    width: row.width != null ? Number(row.width) : null,
    height: row.height != null ? Number(row.height) : null,
  };
}

export async function upsertPreviewDerivative(args: {
  supabase: SupabaseClient;
  ownerUserId: string;
  sourceSha256: string;
  generatorKey: string;
  previewStoragePath: string;
  mimeType: string;
  byteSize: number;
  width?: number | null;
  height?: number | null;
}): Promise<{ ok: boolean; error?: string }> {
  const sha = String(args.sourceSha256 || "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(sha)) return { ok: false, error: "invalid_sha" };
  const payload = {
    owner_user_id: args.ownerUserId,
    source_sha256: sha,
    generator_key: args.generatorKey,
    preview_storage_path: args.previewStoragePath,
    mime_type: args.mimeType,
    byte_size: Math.max(0, Math.floor(Number(args.byteSize) || 0)),
    width: args.width ?? null,
    height: args.height ?? null,
  };
  const { error } = await args.supabase.from("cas_preview_derivatives").upsert(payload, {
    onConflict: "owner_user_id,source_sha256,generator_key",
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
