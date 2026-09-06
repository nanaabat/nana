/**
 * Vault viewcard = featured Seal studio still (Universe / profile / OG face).
 * Server-only: storage list. Clients only render the returned URL string.
 */

import { resolveLatestStoredStudioViewportPreviewUrl } from "@/lib/db/ooo-viewport-capture";

const CONCURRENCY = 6;

export async function resolveVaultViewcardUrl(
  projectId: string,
  forkParentProjectId?: string | null,
): Promise<string | null> {
  const id = String(projectId || "").trim();
  if (!id) return null;
  try {
    return await resolveLatestStoredStudioViewportPreviewUrl(id, forkParentProjectId);
  } catch {
    return null;
  }
}

/** Attach `cover_preview_url` onto project-like rows (mutates copies). */
export async function attachVaultViewcardCovers<
  T extends { id: string; fork_parent_id?: string | null; forkParentId?: string | null },
>(rows: T[]): Promise<(T & { cover_preview_url: string | null })[]> {
  if (rows.length === 0) return [];

  const out: (T & { cover_preview_url: string | null })[] = new Array(rows.length);
  let cursor = 0;

  async function worker() {
    while (cursor < rows.length) {
      const i = cursor++;
      const row = rows[i];
      const parent = row.fork_parent_id ?? row.forkParentId ?? null;
      const cover = await resolveVaultViewcardUrl(row.id, parent);
      out[i] = { ...row, cover_preview_url: cover };
    }
  }

  const n = Math.min(CONCURRENCY, rows.length);
  await Promise.all(Array.from({ length: n }, () => worker()));
  return out;
}
