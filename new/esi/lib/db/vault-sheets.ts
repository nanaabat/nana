/**
 * First-class vault_sheets: Sheet rows, explicit Current seal, code sheets (TEROS + git).
 */

import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { GOS_LANE_MAIN } from "@/lib/gos/types";
import { ensureCanonicalVaultLink, getCanonicalVaultId } from "@/lib/vault/resolve-vault-id";
import type { ParsedSheetThreadInput } from "@/lib/vault/sheet-thread";
import type { User } from "@supabase/supabase-js";

export type VaultSheetKind =
  | "geometry"
  | "cad"
  | "code"
  | "image"
  | "video"
  | "pdf"
  | "simulation"
  | "other";

export type VaultSealEngine = "gos" | "git" | "ooo";

export type VaultSheetRecord = {
  id: string;
  project_id: string;
  canonical_vault_id: string;
  sheet_key: string;
  sheet_kind: VaultSheetKind;
  seal_engine: VaultSealEngine;
  current_seal_id: string | null;
  current_set_at: string | null;
  current_set_by: string | null;
  git_remote_url: string | null;
  git_default_branch: string | null;
  current_git_commit: string | null;
  current_git_ref: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

export type GitCurrentRef = {
  commit_sha: string;
  branch?: string | null;
  repo_path?: string | null;
  message?: string | null;
};

function vaultSheetsMissing(msg: string): boolean {
  return /vault_sheets|relation .* does not exist|schema cache|PGRST/i.test(msg);
}

function inferSheetKind(sheetKey: string, override?: VaultSheetKind): VaultSheetKind {
  if (override) return override;
  const ext = sheetKey.includes(".")
    ? sheetKey.slice(sheetKey.lastIndexOf(".") + 1).toLowerCase()
    : "";
  if (ext === "pdf") return "pdf";
  if (["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return "image";
  if (["mp4", "mov", "webm"].includes(ext)) return "video";
  if (["py", "ts", "tsx", "js", "jsx", "rs", "go", "java", "cs"].includes(ext)) return "code";
  if (["3dm", "rvt", "skp", "sldprt", "sldasm", "dwg", "dxf"].includes(ext)) return "cad";
  return "cad";
}

function rowToVaultSheet(row: Record<string, unknown>): VaultSheetRecord {
  return {
    id: String(row.id),
    project_id: String(row.project_id),
    canonical_vault_id: String(row.canonical_vault_id),
    sheet_key: String(row.sheet_key),
    sheet_kind: String(row.sheet_kind) as VaultSheetKind,
    seal_engine: String(row.seal_engine) as VaultSealEngine,
    current_seal_id: row.current_seal_id != null ? String(row.current_seal_id) : null,
    current_set_at: row.current_set_at != null ? String(row.current_set_at) : null,
    current_set_by: row.current_set_by != null ? String(row.current_set_by) : null,
    git_remote_url: row.git_remote_url != null ? String(row.git_remote_url) : null,
    git_default_branch: row.git_default_branch != null ? String(row.git_default_branch) : null,
    current_git_commit: row.current_git_commit != null ? String(row.current_git_commit) : null,
    current_git_ref:
      row.current_git_ref != null && typeof row.current_git_ref === "object"
        ? (row.current_git_ref as Record<string, unknown>)
        : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export async function listVaultSheetRecords(projectId: string): Promise<VaultSheetRecord[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("vault_sheets")
    .select("*")
    .eq("project_id", projectId)
    .order("sheet_key", { ascending: true });

  if (error) {
    if (vaultSheetsMissing(error.message)) return [];
    throw new Error(error.message);
  }
  return (data ?? []).map((row) => rowToVaultSheet(row as Record<string, unknown>));
}

export async function getVaultSheetRecord(
  projectId: string,
  sheetKey: string
): Promise<VaultSheetRecord | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("vault_sheets")
    .select("*")
    .eq("project_id", projectId)
    .eq("sheet_key", sheetKey)
    .maybeSingle();

  if (error) {
    if (vaultSheetsMissing(error.message)) return null;
    throw new Error(error.message);
  }
  if (!data) return null;
  return rowToVaultSheet(data as Record<string, unknown>);
}

async function resolveCanonicalForProject(projectId: string, ownerId?: string): Promise<string> {
  const existing = await getCanonicalVaultId(projectId);
  if (existing) return existing;
  if (!ownerId) throw new Error("canonical_vault_id required");
  const linked = await ensureCanonicalVaultLink({ projectId, ownerId });
  return linked.canonical_vault_id;
}

async function attachSheetToThread(input: {
  projectId: string;
  sheetId: string;
  actor: User;
  thread: ParsedSheetThreadInput;
}): Promise<string | null> {
  if (!input.thread.attach) return null;

  const { attachSheetsToVaultThread, createVaultThread } = await import("@/lib/db/vault-threads");

  if ("thread_id" in input.thread && input.thread.thread_id) {
    await attachSheetsToVaultThread({
      projectId: input.projectId,
      threadId: input.thread.thread_id,
      sheetIds: [input.sheetId],
    });
    return input.thread.thread_id;
  }

  if ("thread_title" in input.thread && input.thread.thread_title) {
    const thread = await createVaultThread(input.actor, {
      projectId: input.projectId,
      title: input.thread.thread_title,
      sheetIds: [input.sheetId],
    });
    return thread.id;
  }

  return null;
}

/** Ensure sheet row exists; optionally attach to a Vault Thread (Echo: optional on create). */
export async function ensureVaultSheet(input: {
  projectId: string;
  sheetKey: string;
  actorUserId: string;
  actor?: User;
  sheetKind?: VaultSheetKind;
  sealEngine?: VaultSealEngine;
  thread?: ParsedSheetThreadInput;
  currentSealId?: string | null;
}): Promise<VaultSheetRecord> {
  const canonical = await resolveCanonicalForProject(input.projectId, input.actorUserId);
  const sheet_kind = inferSheetKind(input.sheetKey, input.sheetKind);
  const seal_engine = input.sealEngine ?? "gos";
  const now = new Date().toISOString();

  const admin = createSupabaseServiceRoleClient();
  const supabase = admin ?? (await createSupabaseServerClient());

  const payload: Record<string, unknown> = {
    project_id: input.projectId,
    canonical_vault_id: canonical,
    sheet_key: input.sheetKey,
    sheet_kind,
    seal_engine,
    updated_at: now,
  };
  if (input.currentSealId) {
    payload.current_seal_id = input.currentSealId;
    payload.current_set_at = now;
    payload.current_set_by = input.actorUserId;
  }

  const { data, error } = await supabase
    .from("vault_sheets")
    .upsert(payload, { onConflict: "project_id,sheet_key" })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  const sheet = rowToVaultSheet(data as Record<string, unknown>);

  if (input.thread?.attach && input.actor) {
    await attachSheetToThread({
      projectId: input.projectId,
      sheetId: sheet.id,
      actor: input.actor,
      thread: input.thread,
    });
  }

  return sheet;
}

function actorFromId(userId: string): User {
  return { id: userId } as User;
}

/** Upsert sheet row when a GOS seal lands on main. */
export async function setCurrentGosSeal(input: {
  projectId: string;
  ownerId?: string;
  sheetKey: string;
  sealId: string;
  actorUserId: string;
  actor?: User;
  laneKey?: string;
  sheetKind?: VaultSheetKind;
  thread?: ParsedSheetThreadInput;
}): Promise<void> {
  if ((input.laneKey ?? GOS_LANE_MAIN) !== GOS_LANE_MAIN) return;

  const existing = await getVaultSheetRecord(input.projectId, input.sheetKey);
  const isNewSheet = !existing;
  const thread =
    isNewSheet && input.thread?.attach ? input.thread : { attach: false as const };

  await ensureVaultSheet({
    projectId: input.projectId,
    sheetKey: input.sheetKey,
    actorUserId: input.actorUserId,
    actor: input.actor ?? actorFromId(input.actorUserId),
    sheetKind: input.sheetKind,
    sealEngine: "gos",
    thread,
    currentSealId: input.sealId,
  });
}

/** Register or update a code sheet current commit (TEROS + git). */
export async function setCurrentGitSeal(input: {
  projectId: string;
  ownerId: string;
  sheetKey: string;
  actorUserId: string;
  gitRemoteUrl?: string | null;
  gitDefaultBranch?: string | null;
  gitRef: GitCurrentRef;
}): Promise<VaultSheetRecord> {
  const canonical = await resolveCanonicalForProject(input.projectId, input.ownerId);
  const now = new Date().toISOString();
  const commit = String(input.gitRef.commit_sha || "").trim();
  if (!commit) throw new Error("commit_sha required");

  const admin = createSupabaseServiceRoleClient();
  const supabase = admin ?? (await createSupabaseServerClient());

  const payload = {
    project_id: input.projectId,
    canonical_vault_id: canonical,
    sheet_key: input.sheetKey,
    sheet_kind: "code" as const,
    seal_engine: "git" as const,
    current_seal_id: null,
    current_set_at: now,
    current_set_by: input.actorUserId,
    git_remote_url: input.gitRemoteUrl?.trim() || null,
    git_default_branch: input.gitDefaultBranch?.trim() || "main",
    current_git_commit: commit,
    current_git_ref: {
      commit_sha: commit,
      branch: input.gitRef.branch ?? input.gitDefaultBranch ?? "main",
      repo_path: input.gitRef.repo_path ?? null,
      message: input.gitRef.message ?? null,
    },
    updated_at: now,
  };

  const { data, error } = await supabase
    .from("vault_sheets")
    .upsert(payload, { onConflict: "project_id,sheet_key" })
    .select("*")
    .single();

  if (error) throw new Error(error.message);
  return rowToVaultSheet(data as Record<string, unknown>);
}

export function currentSealIdForSheet(
  record: VaultSheetRecord | undefined,
  inferredMainTipId: string | null
): string | null {
  if (record?.seal_engine === "gos" && record.current_seal_id) return record.current_seal_id;
  return inferredMainTipId;
}
