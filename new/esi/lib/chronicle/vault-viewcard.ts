/**
 * Vault viewcard = featured Seal studio still (Universe / profile / OG face).
 * Prefer persisted projects.cover_preview_url; storage list is fallback only.
 */

import { resolveLatestStoredStudioViewportPreviewUrl } from "@/lib/db/ooo-viewport-capture";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

const CONCURRENCY = 6;

function isViewcardSchemaMissing(message: string): boolean {
  return /cover_preview_url|cover_record_id|cover_updated_at|schema cache|column/i.test(
    message,
  );
}

/** Persist Seal studio face on the project (Pinterest: pin image known at write time). */
export async function setProjectViewcard(input: {
  projectId: string;
  coverPreviewUrl: string;
  coverRecordId?: string | null;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;
  const url = String(input.coverPreviewUrl || "").trim();
  if (!url) return;

  const { error } = await admin
    .from("projects")
    .update({
      cover_preview_url: url,
      cover_record_id: input.coverRecordId?.trim() || null,
      cover_updated_at: new Date().toISOString(),
    })
    .eq("id", input.projectId);

  if (error && !isViewcardSchemaMissing(error.message || "")) {
    console.warn("[vault-viewcard] set failed:", error.message);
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
        void setProjectViewcard({ projectId: row.id, coverPreviewUrl: cover });
      }
    }
  }

  const n = Math.min(CONCURRENCY, rows.length);
  await Promise.all(Array.from({ length: n }, () => worker()));
  return out;
}
