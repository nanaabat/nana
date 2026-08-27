/**
 * Durable project tip CAD pointer (projects.tip_state_id + metadata).
 * Chronicle enricher and fork gate read this first so Download stays unlocked
 * after tip-cad commit even when tip is outside a short "latest states" window.
 */

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { designFileKind } from "@/lib/utils/file-kind";

export type ProjectTipCad = {
  stateId: string;
  filename: string;
  sha256: string | null;
  byteSize: number | null;
  updatedAt: string | null;
  ext: string;
  fileKind: string;
};

export type TipCadReadiness = {
  tip_ready: boolean;
  project_id: string;
  /** Core OOO vault id (proj_…) for dual-laptop OooConnect / .ooo sidecar. */
  ooo_vault_id: string | null;
  tip_state_id: string | null;
  tip_filename: string | null;
  tip_sha256: string | null;
  tip_byte_size: number | null;
  tip_updated_at: string | null;
  reason: "ready" | "no_tip_on_project" | "service_role_unavailable" | "project_missing";
};

function isTipPointerSchemaMissing(msg: string): boolean {
  return /tip_state_id|tip_filename|tip_sha256|tip_byte_size|tip_updated_at|schema cache|PGRST/i.test(
    msg,
  );
}

function hitFromPointer(row: {
  tip_state_id?: string | null;
  tip_filename?: string | null;
  tip_sha256?: string | null;
  tip_byte_size?: number | null;
  tip_updated_at?: string | null;
}): ProjectTipCad | null {
  const stateId = String(row.tip_state_id || "").trim();
  const filename = String(row.tip_filename || "").trim() || "tip.3dm";
  if (!stateId) return null;
  const { ext, label: fileKind } = designFileKind(filename);
  return {
    stateId,
    filename,
    sha256: row.tip_sha256 ? String(row.tip_sha256) : null,
    byteSize:
      row.tip_byte_size != null && Number.isFinite(Number(row.tip_byte_size))
        ? Number(row.tip_byte_size)
        : null,
    updatedAt: row.tip_updated_at ? String(row.tip_updated_at) : null,
    ext,
    fileKind,
  };
}

/** After fork copy: point child project at tip primary so Chronicle Download unlocks. */
export async function syncTipCadPointerFromStateFile(input: {
  projectId: string;
  stateId: string;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const { data: tipFile, error } = await admin
    .from("state_files")
    .select(
      "original_filename, sha256, file_size_bytes, storage_path, cas_object_id, artifact_role",
    )
    .eq("state_id", input.stateId)
    .eq("artifact_role", "primary")
    .maybeSingle();
  if (error || !tipFile) return;

  const row = tipFile as {
    original_filename?: string;
    sha256?: string;
    file_size_bytes?: number;
    storage_path?: string;
    cas_object_id?: string;
  };

  let byteSize = Number(row.file_size_bytes ?? 0);
  if (!(byteSize > 0)) return;

  let hash = String(row.sha256 || "").replace(/^sha256:/i, "").trim();
  const inlinePath = String(row.storage_path || "").trim();
  const casId = String(row.cas_object_id || "").trim();

  if ((!inlinePath || inlinePath.startsWith("cas://")) && casId) {
    const { data: cas } = await admin
      .from("cas_objects")
      .select("storage_path, byte_size")
      .eq("id", casId)
      .maybeSingle();
    if (cas) {
      const casPath = String((cas as { storage_path?: string }).storage_path || "").trim();
      if (casPath && !casPath.startsWith("cas://")) {
        if (!(byteSize > 0)) {
          byteSize = Number((cas as { byte_size?: number }).byte_size ?? 0);
        }
      }
    }
  }

  if (!hash || hash === "pending") return;

  const filename = String(row.original_filename || "").trim() || "tip.3dm";
  await setProjectTipCadPointer({
    projectId: input.projectId,
    stateId: input.stateId,
    filename,
    sha256: hash,
    byteSize,
  });
}

/** Persist tip pointer after tip-cad commit / reuse. Tolerates missing migration. */
export async function setProjectTipCadPointer(input: {
  projectId: string;
  stateId: string;
  filename: string;
  sha256: string;
  byteSize: number;
}): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const nowIso = new Date().toISOString();
  const { error } = await admin
    .from("projects")
    .update({
      tip_state_id: input.stateId,
      tip_filename: input.filename,
      tip_sha256: input.sha256,
      tip_byte_size: input.byteSize,
      tip_updated_at: nowIso,
    })
    .eq("id", input.projectId);

  if (error && !isTipPointerSchemaMissing(error.message || "")) {
    // Non-fatal: Chronicle can still find tip via state_files scan.
    console.warn("[tip-cad-pointer] set failed:", error.message);
  }
}

/**
 * Read tip pointer. If unset, backfill from newest primary state_file (up to 200)
 * so vaults tip-cad'd before this migration unlock Download without re-upload.
 */
export async function getProjectTipCadPointer(
  projectId: string,
): Promise<ProjectTipCad | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data: project, error } = await admin
    .from("projects")
    .select("id, tip_state_id, tip_filename, tip_sha256, tip_byte_size, tip_updated_at")
    .eq("id", projectId)
    .maybeSingle();

  if (error) {
    if (isTipPointerSchemaMissing(error.message || "")) {
      return backfillFromStateFiles(projectId, { persist: false });
    }
    return null;
  }
  if (!project?.id) return null;

  const fromCol = hitFromPointer(project as Record<string, unknown>);
  if (fromCol) {
    // Verify primary file still exists for this state.
    const { data: file } = await admin
      .from("state_files")
      .select("state_id, original_filename, storage_path, sha256, file_size_bytes")
      .eq("state_id", fromCol.stateId)
      .eq("artifact_role", "primary")
      .limit(1)
      .maybeSingle();
    if (file?.storage_path) {
      const filename =
        String((file as { original_filename?: string }).original_filename || "").trim() ||
        fromCol.filename;
      const byteSize =
        (file as { file_size_bytes?: number }).file_size_bytes != null
          ? Number((file as { file_size_bytes: number }).file_size_bytes)
          : fromCol.byteSize;
      // Known-empty tip must not unlock Chronicle Download / Open.
      if (byteSize === 0) {
        /* fall through to backfill */
      } else {
        const { ext, label: fileKind } = designFileKind(filename);
        return {
          stateId: fromCol.stateId,
          filename,
          sha256:
            String((file as { sha256?: string }).sha256 || "").trim() || fromCol.sha256,
          byteSize,
          updatedAt: fromCol.updatedAt,
          ext,
          fileKind,
        };
      }
    }
  }

  return backfillFromStateFiles(projectId, { persist: true });
}

async function backfillFromStateFiles(
  projectId: string,
  opts: { persist: boolean },
): Promise<ProjectTipCad | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data: states, error } = await admin
    .from("states")
    .select("id")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error || !states?.length) return null;

  const stateIds = states
    .map((s) => String((s as { id?: string }).id || "").trim())
    .filter(Boolean);
  if (!stateIds.length) return null;

  const { data: files, error: filesErr } = await admin
    .from("state_files")
    .select("state_id, original_filename, storage_path, sha256, file_size_bytes, created_at")
    .in("state_id", stateIds)
    .eq("artifact_role", "primary");

  if (filesErr || !files?.length) return null;

  const byState = new Map<string, (typeof files)[number]>();
  for (const row of files) {
    const sid = String((row as { state_id?: string }).state_id || "").trim();
    if (!sid || byState.has(sid)) continue;
    byState.set(sid, row);
  }

  for (const id of stateIds) {
    const row = byState.get(id);
    if (!row) continue;
    const filename =
      String((row as { original_filename?: string }).original_filename || "").trim() || "tip.3dm";
    const path = String((row as { storage_path?: string }).storage_path || "").trim();
    if (!path) continue;
    const sha256 = String((row as { sha256?: string }).sha256 || "").trim() || null;
    const byteSize =
      (row as { file_size_bytes?: number }).file_size_bytes != null
        ? Number((row as { file_size_bytes: number }).file_size_bytes)
        : null;
    if (byteSize === 0) continue;
    const { ext, label: fileKind } = designFileKind(filename);
    const tip: ProjectTipCad = {
      stateId: id,
      filename,
      sha256,
      byteSize,
      updatedAt: null,
      ext,
      fileKind,
    };
    if (opts.persist && sha256 && byteSize != null && byteSize > 0) {
      await setProjectTipCadPointer({
        projectId,
        stateId: id,
        filename,
        sha256,
        byteSize,
      });
    }
    return tip;
  }
  return null;
}

export async function inspectTipCadReadiness(projectId: string): Promise<TipCadReadiness> {
  const admin = createSupabaseServiceRoleClient();
  // ooo_vault_id is filled by the tip-cad API route (server-only vault-link lookup).
  // Keep this module free of next/headers so Chronicle client can import tipCadBlockedMessage.

  if (!admin) {
    return {
      tip_ready: false,
      project_id: projectId,
      ooo_vault_id: null,
      tip_state_id: null,
      tip_filename: null,
      tip_sha256: null,
      tip_byte_size: null,
      tip_updated_at: null,
      reason: "service_role_unavailable",
    };
  }

  const { data: project, error } = await admin
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .maybeSingle();
  if (error || !project?.id) {
    return {
      tip_ready: false,
      project_id: projectId,
      ooo_vault_id: null,
      tip_state_id: null,
      tip_filename: null,
      tip_sha256: null,
      tip_byte_size: null,
      tip_updated_at: null,
      reason: "project_missing",
    };
  }

  const tip = await getProjectTipCadPointer(projectId);
  if (!tip || tip.byteSize === 0) {
    return {
      tip_ready: false,
      project_id: projectId,
      ooo_vault_id: null,
      tip_state_id: null,
      tip_filename: null,
      tip_sha256: null,
      tip_byte_size: tip?.byteSize === 0 ? 0 : null,
      tip_updated_at: null,
      reason: "no_tip_on_project",
    };
  }

  return {
    tip_ready: true,
    project_id: projectId,
    ooo_vault_id: null,
    tip_state_id: tip.stateId,
    tip_filename: tip.filename,
    tip_sha256: tip.sha256,
    tip_byte_size: tip.byteSize,
    tip_updated_at: tip.updatedAt,
    reason: "ready",
  };
}

/** User-facing Chronicle / Rhino copy for a blocked tip. */
export function tipCadBlockedMessage(
  hostLabel: string,
  reason: TipCadReadiness["reason"] | "no_tip_on_project" = "no_tip_on_project",
): string {
  const host = hostLabel.trim() || "CAD";
  if (reason === "service_role_unavailable") {
    return "Exact CAD check unavailable on this host (server config). Retry shortly.";
  }
  if (reason === "project_missing") {
    return "Vault project not found for exact CAD.";
  }
  return (
    `No exact file on web yet. In ${host} (Echo 1.5.93+): stay signed in, Seal once, ` +
    `wait for "Chronicle ready" (file + still) in the command line, then refresh.`
  );
}
