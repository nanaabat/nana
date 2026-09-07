/**
 * Vault viewcard = featured Seal studio still or owner-set still/video face.
 * Prefer persisted projects.cover_preview_url; storage list is fallback only.
 */

import { resolveLatestStoredStudioViewportPreviewUrl } from "@/lib/db/ooo-viewport-capture";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

const CONCURRENCY = 6;

function isViewcardSchemaMissing(message: string): boolean {
  return /cover_preview_url|cover_record_id|cover_updated_at|cover_media_kind|cover_mime|schema cache|column/i.test(
    message,
  );
}

export type VaultCoverMediaKind = "image" | "video";

/**
 * Persist Seal studio / manual face on the project (Pinterest: face known at write time).
 * Throws when the write fails so upload routes do not report success without a sticky cover.
 */
export async function setProjectViewcard(input: {
  projectId: string;
  coverPreviewUrl: string;
  coverRecordId?: string | null;
  coverMediaKind?: VaultCoverMediaKind | null;
  coverMime?: string | null;
  /** When true, never replace an owner-set manual face (Seal studio auto-pin). */
  skipIfManual?: boolean;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    throw new Error("Service role required to save vault face");
  }
  const url = String(input.coverPreviewUrl || "").trim();
  if (!url) return;

  if (input.skipIfManual) {
    const { data: existing } = await admin
      .from("projects")
      .select("cover_record_id")
      .eq("id", input.projectId)
      .maybeSingle();
    const recordId = String(
      (existing as { cover_record_id?: string | null } | null)?.cover_record_id || "",
    ).trim();
    if (recordId === "manual") return;
  }

  const base: Record<string, unknown> = {
    cover_preview_url: url,
    cover_record_id: input.coverRecordId?.trim() || null,
    cover_updated_at: new Date().toISOString(),
  };
  if (input.coverMediaKind != null) {
    base.cover_media_kind = input.coverMediaKind;
  }
  if (input.coverMime != null) {
    base.cover_mime = input.coverMime;
  }

  let { error } = await admin.from("projects").update(base).eq("id", input.projectId);

  // Soft-map: older DBs without kind/mime columns.
  if (error && /cover_media_kind|cover_mime/i.test(error.message || "")) {
    const legacy = {
      cover_preview_url: url,
      cover_record_id: input.coverRecordId?.trim() || null,
      cover_updated_at: new Date().toISOString(),
    };
    ({ error } = await admin.from("projects").update(legacy).eq("id", input.projectId));
  }

  if (error) {
    if (isViewcardSchemaMissing(error.message || "")) {
      throw new Error(
        "Vault face columns missing on database. Apply cover_preview_url / cover_media_kind migration.",
      );
    }
    throw new Error(error.message || "Could not save vault face");
  }
}

export async function resolveVaultViewcardUrl(
  projectId: string,
  forkParentProjectId?: string | null,
): Promise<string | null> {
  const id = String(projectId || "").trim();
  if (!id) return null;

  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    const { data, error } = await admin
      .from("projects")
      .select("cover_preview_url")
      .eq("id", id)
      .maybeSingle();
    if (!error) {
      const cached = String((data as { cover_preview_url?: string } | null)?.cover_preview_url || "").trim();
      if (cached) return cached;
    }
  }

  try {
    return await resolveLatestStoredStudioViewportPreviewUrl(id, forkParentProjectId);
  } catch {
    return null;
  }
}

/** Attach `cover_preview_url` onto project-like rows. Skip storage when column is set. */
export async function attachVaultViewcardCovers<
  T extends {
    id: string;
    fork_parent_id?: string | null;
    forkParentId?: string | null;
    cover_preview_url?: string | null;
  },
>(rows: T[]): Promise<(T & { cover_preview_url: string | null })[]> {
  if (rows.length === 0) return [];

  const out: (T & { cover_preview_url: string | null })[] = new Array(rows.length);
  let cursor = 0;

  async function worker() {
    while (cursor < rows.length) {
      const i = cursor++;
      const row = rows[i];
      const existing = String(row.cover_preview_url || "").trim();
      if (existing) {
        out[i] = { ...row, cover_preview_url: existing };
        continue;
      }
      const parent = row.fork_parent_id ?? row.forkParentId ?? null;
      const cover = await resolveVaultViewcardUrl(row.id, parent);
      out[i] = { ...row, cover_preview_url: cover };
      if (cover) {
        void setProjectViewcard({
          projectId: row.id,
          coverPreviewUrl: cover,
          skipIfManual: true,
        }).catch(() => {
          /* best-effort backfill */
        });
      }
    }
  }

  const n = Math.min(CONCURRENCY, rows.length);
  await Promise.all(Array.from({ length: n }, () => worker()));
  return out;
}
