/**
 * Vault Threads: optional lines of development connecting Sheets (many-to-many).
 * Not Line / Crit Line.
 */

import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/db/server";
import { getCanonicalVaultId } from "@/lib/vault/resolve-vault-id";
import type { VaultSheetRecord } from "@/lib/db/vault-sheets";

export type VaultThreadRecord = {
  id: string;
  project_id: string;
  canonical_vault_id: string;
  title: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  sheet_ids: string[];
};

function threadsMissing(msg: string): boolean {
  return /vault_threads|vault_thread_sheets|relation .* does not exist|schema cache|PGRST/i.test(msg);
}

function rowToThread(
  row: Record<string, unknown>,
  sheetIds: string[] = []
): VaultThreadRecord {
  return {
    id: String(row.id),
    project_id: String(row.project_id),
    canonical_vault_id: String(row.canonical_vault_id),
    title: String(row.title),
    created_by: String(row.created_by),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    sheet_ids: sheetIds,
  };
}

export async function listVaultThreads(projectId: string): Promise<VaultThreadRecord[]> {
  const supabase = await createSupabaseServerClient();
  const { data: threads, error } = await supabase
    .from("vault_threads")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (error) {
    if (threadsMissing(error.message)) return [];
    throw new Error(error.message);
  }

  const ids = (threads ?? []).map((t) => String((t as { id: string }).id));
  const sheetMap = new Map<string, string[]>();
  if (ids.length) {
    const { data: links } = await supabase
      .from("vault_thread_sheets")
      .select("thread_id, sheet_id")
      .in("thread_id", ids);
    for (const link of links ?? []) {
      const tid = String((link as { thread_id: string }).thread_id);
      const sid = String((link as { sheet_id: string }).sheet_id);
      const list = sheetMap.get(tid) || [];
      list.push(sid);
      sheetMap.set(tid, list);
    }
  }

  return (threads ?? []).map((row) =>
    rowToThread(row as Record<string, unknown>, sheetMap.get(String((row as { id: string }).id)) || [])
  );
}

export async function createVaultThread(
  user: User,
  input: { projectId: string; title: string; sheetIds?: string[] }
): Promise<VaultThreadRecord> {
  const title = String(input.title || "").trim();
  if (!title) throw new Error("title required");

  const canonical = await getCanonicalVaultId(input.projectId);
  if (!canonical) throw new Error("canonical_vault_id required");

  const supabase = await createSupabaseServerClient();
  const now = new Date().toISOString();
  const { data: thread, error } = await supabase
    .from("vault_threads")
    .insert({
      project_id: input.projectId,
      canonical_vault_id: canonical,
      title,
      created_by: user.id,
      created_at: now,
      updated_at: now,
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  const sheetIds = [...new Set((input.sheetIds || []).map((id) => String(id).trim()).filter(Boolean))];
  if (sheetIds.length) {
    const { error: linkErr } = await supabase.from("vault_thread_sheets").insert(
      sheetIds.map((sheet_id) => ({
        thread_id: String((thread as { id: string }).id),
        sheet_id,
      }))
    );
    if (linkErr) throw new Error(linkErr.message);
  }

  return rowToThread(thread as Record<string, unknown>, sheetIds);
}

export async function attachSheetsToVaultThread(input: {
  projectId: string;
  threadId: string;
  sheetIds: string[];
}): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const unique = [...new Set(input.sheetIds.map((id) => String(id).trim()).filter(Boolean))];
  if (!unique.length) return;

  const { data: thread } = await supabase
    .from("vault_threads")
    .select("id")
    .eq("id", input.threadId)
    .eq("project_id", input.projectId)
    .maybeSingle();
  if (!thread) throw new Error("Thread not found");

  const { error } = await supabase.from("vault_thread_sheets").upsert(
    unique.map((sheet_id) => ({ thread_id: input.threadId, sheet_id })),
    { onConflict: "thread_id,sheet_id", ignoreDuplicates: true }
  );
  if (error) throw new Error(error.message);
}

export type VaultThreadWithSheets = VaultThreadRecord & {
  sheets: Pick<VaultSheetRecord, "id" | "sheet_key" | "sheet_kind" | "current_seal_id">[];
};

export async function getVaultThreadDetail(
  projectId: string,
  threadId: string
): Promise<VaultThreadWithSheets | null> {
  const supabase = await createSupabaseServerClient();
  const { data: thread, error } = await supabase
    .from("vault_threads")
    .select("*")
    .eq("id", threadId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (error || !thread) return null;

  const { data: links } = await supabase
    .from("vault_thread_sheets")
    .select("sheet_id")
    .eq("thread_id", threadId);

  const sheetIds = (links ?? []).map((l) => String((l as { sheet_id: string }).sheet_id));
  let sheets: VaultThreadWithSheets["sheets"] = [];
  if (sheetIds.length) {
    const { data: sheetRows } = await supabase
      .from("vault_sheets")
      .select("id, sheet_key, sheet_kind, current_seal_id")
      .in("id", sheetIds);
    sheets = (sheetRows ?? []).map((s) => ({
      id: String((s as { id: string }).id),
      sheet_key: String((s as { sheet_key: string }).sheet_key),
      sheet_kind: String((s as { sheet_kind: string }).sheet_kind) as VaultSheetRecord["sheet_kind"],
      current_seal_id:
        (s as { current_seal_id?: string | null }).current_seal_id != null
          ? String((s as { current_seal_id: string }).current_seal_id)
          : null,
    }));
  }

  return {
    ...rowToThread(thread as Record<string, unknown>, sheetIds),
    sheets,
  };
}
