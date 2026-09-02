/**
 * Client helper for optional Vault Thread + Sheet registration (web, Desk, Echo).
 */

import { ECHO_SHEET_THREAD_COPY } from "@/lib/vault/sheet-thread";

export type RegisterVaultSheetInput = {
  sheet_key: string;
  sheet_kind?: string;
  thread_id?: string;
  thread_title?: string;
  attach_thread?: boolean;
};

export type VaultThreadSummary = {
  id: string;
  title: string;
  sheet_ids: string[];
};

export const REGISTER_SHEET_COPY = {
  ...ECHO_SHEET_THREAD_COPY,
  registerFailed: "Could not register sheet on this vault.",
} as const;

export async function registerVaultSheet(
  projectId: string,
  input: RegisterVaultSheetInput,
  init?: RequestInit,
): Promise<{ ok: true; sheet_id: string; thread_id: string | null } | { ok: false; error: string }> {
  const sheetKey = String(input.sheet_key || "").trim();
  if (!sheetKey) return { ok: false, error: "sheet_key required" };

  const res = await fetch(`/api/projects/${projectId}/sheets`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    credentials: "include",
    ...init,
    body: JSON.stringify({
      sheet_key: sheetKey,
      ...(input.sheet_kind ? { sheet_kind: input.sheet_kind } : {}),
      ...(input.thread_id ? { thread_id: input.thread_id } : {}),
      ...(input.thread_title ? { thread_title: input.thread_title } : {}),
      ...(input.attach_thread === false ? { attach_thread: false } : {}),
    }),
  });

  const json = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    sheet_id?: string;
    thread_id?: string | null;
    error?: string;
  };

  if (!res.ok || !json.ok) {
    return { ok: false, error: json.error || REGISTER_SHEET_COPY.registerFailed };
  }

  return {
    ok: true,
    sheet_id: String(json.sheet_id || ""),
    thread_id: json.thread_id != null ? String(json.thread_id) : null,
  };
}
