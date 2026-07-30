/**
 * Persist exact tip CAD (.3dm / host file) onto a vault so Chronicle Download works.
 * Prefer CAS presign + hash-only commit (Rhino / Desktop) so large sheets bypass Vercel body limits.
 */

import { createHash } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { ensureCadDownloadFilename } from "@/lib/db/states";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { casBlobStorageObjectPath } from "@/lib/cas/blob-path";
import { setProjectTipCadPointer } from "@/lib/ooo/tip-cad-pointer";

const MAX_TIP_BYTES = 80 * 1024 * 1024;

export type TipCadUploadResult = {
  stateId: string;
  projectId: string;
  filename: string;
  byteSize: number;
  sha256: string;
  /** True when record_id linked (or inserted) onto ooo_events.state_id. */
  linked: boolean;
  reused: boolean;
};

function tipMime(filename: string): string {
  return filename.toLowerCase().endsWith(".3dm")
    ? "application/x-rhino-3dm"
    : "application/octet-stream";
}

/**
 * Link tip commit to the Echo History moment (client_event_id = Core record_id).
 * Updates all matching rows so Seal tip + mirrored moments get Chronicle Download.
 */
async function linkOooEventState(input: {
  projectId: string;
  recordId: string | null;
  stateId: string;
}): Promise<boolean> {
  const recordId = input.recordId?.trim();
  if (!recordId) return false;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;

  const { data: updated, error } = await admin
    .from("ooo_events")
    .update({ state_id: input.stateId })
    .eq("project_id", input.projectId)
    .eq("client_event_id", recordId)
    .select("id");

  if (error) return false;
  if (updated?.length) return true;

  const { error: insertErr } = await admin.from("ooo_events").insert({
    id: crypto.randomUUID(),
    project_id: input.projectId,
    state_id: input.stateId,
    client_event_id: recordId,
    event_kind: "action",
    event_name: "tip_cad",
    change_unit_label: "Tip CAD",
    actor_type: "system",
    payload: { tip_cad_state_id: input.stateId, record_id: recordId },
    happened_at: new Date().toISOString(),
  });
  return !insertErr;
}

function isCasSchemaMissing(msg: string): boolean {
  return /cas_objects|relation .* does not exist|schema cache|PGRST/i.test(msg);
}

async function resolveCasObject(input: {
  userId: string;
  sha256: string;
  byteSize: number;
}): Promise<{ storagePath: string; casObjectId: string | null }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Service role unavailable for tip CAD");

  const fallbackPath = casBlobStorageObjectPath(input.userId, input.sha256);
  const { data: cas, error } = await admin
    .from("cas_objects")
    .select("id, storage_path, byte_size")
    .eq("owner_user_id", input.userId)
    .eq("hash_algo", "sha256")
    .eq("blob_hash", input.sha256)
    .eq("byte_size", input.byteSize)
    .maybeSingle();

  if (error) {
    if (isCasSchemaMissing(error.message || "")) {
      return { storagePath: fallbackPath, casObjectId: null };
    }
    throw new Error(error.message);
  }
  if (cas?.storage_path) {
    return {
      storagePath: String(cas.storage_path),
      casObjectId: cas.id ? String(cas.id) : null,
    };
  }

  // CAS row missing but path may already exist from a racing upload / schema-less host.
  return { storagePath: fallbackPath, casObjectId: null };
}

/** Confirm tip bytes landed in Storage even when cas_objects is unavailable. */
async function assertTipBlobInStorage(storagePath: string): Promise<void> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Service role unavailable for tip CAD");
  // createSignedUrl alone does not prove existence; HEAD the signed URL.
  const { data: signed, error: signErr } = await admin.storage
    .from("state-files")
    .createSignedUrl(storagePath, 60);
  if (!signErr && signed?.signedUrl) {
    try {
      const head = await fetch(signed.signedUrl, { method: "HEAD" });
      if (head.ok) return;
      // Some Storage gateways reject HEAD; fall through to GET range / list.
      if (head.status === 405 || head.status === 501) {
        const get = await fetch(signed.signedUrl, {
          headers: { Range: "bytes=0-0" },
        });
        if (get.ok || get.status === 206) return;
      }
    } catch {
      /* fall through to list */
    }
  }

  const parent = storagePath.split("/").slice(0, -1).join("/");
  const leaf = storagePath.split("/").pop() || "";
  const { data: listed, error } = await admin.storage
    .from("state-files")
    .list(parent, { search: leaf, limit: 20 });
  if (error) {
    throw new Error(`Tip storage check failed: ${error.message || signErr?.message || "unknown"}`);
  }
  const row = (listed ?? []).find((f) => f.name === leaf);
  if (!row) {
    throw new Error("Tip CAD blob not found in storage. Retry Seal/Save after Connect.");
  }
}

/**
 * Tip commits use service role so Rhino Bearer uploads are not blocked by
 * createCommitState's owner-only filter (collaborators / RLS edge cases).
 */
async function insertTipCadState(input: {
  userId: string;
  projectId: string;
  filename: string;
  sha256: string;
  byteSize: number;
  mime: string;
  commitMessage: string;
  storagePath: string;
  casObjectId: string | null;
}): Promise<string> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Service role unavailable for tip CAD");

  const { data: project, error: projectError } = await admin
    .from("projects")
    .select("id")
    .eq("id", input.projectId)
    .maybeSingle();
  if (projectError) throw new Error(projectError.message);
  if (!project?.id) throw new Error("Project not found for tip CAD");

  const stateId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  await admin
    .from("states")
    .update({ current: false })
    .eq("project_id", input.projectId)
    .eq("current", true);

  const { error: stateErr } = await admin.from("states").insert({
    id: stateId,
    project_id: input.projectId,
    created_by: input.userId,
    state_type: "commit",
    commit_message: input.commitMessage.slice(0, 500),
    parent_state_id: null,
    current: true,
    source: "web_manual",
    lane_key: "model",
    lineage_type: null,
    ooo_version: "echo",
    created_at: nowIso,
  });
  if (stateErr) throw new Error(stateErr.message);

  // Prefer CAS columns when present. Older hosts missing migrations still get
  // Chronicle Download via sha256 + storage_path alone (see Rhino 503 on hash_algo).
  const fileRow: Record<string, unknown> = {
    id: crypto.randomUUID(),
    state_id: stateId,
    storage_path: input.storagePath,
    original_filename: input.filename,
    file_size_bytes: input.byteSize,
    sha256: input.sha256,
    hash_algo: "sha256",
    mime_type: input.mime,
    artifact_role: "primary",
    created_at: nowIso,
  };
  if (input.casObjectId) fileRow.cas_object_id = input.casObjectId;

  const optionalCols = ["cas_object_id", "hash_algo", "canonical_hash", "semantic_hash"] as const;
  let { error: fileErr } = await admin.from("state_files").insert(fileRow);
  for (let attempt = 0; attempt < optionalCols.length && fileErr; attempt++) {
    const msg = fileErr.message || "";
    const missing = optionalCols.find(
      (col) =>
        fileRow[col] !== undefined &&
        new RegExp(`['\"]?${col}['\"]?\\s+column|column\\s+['\"]?${col}['\"]?`, "i").test(msg),
    );
    if (!missing) break;
    delete fileRow[missing];
    ({ error: fileErr } = await admin.from("state_files").insert(fileRow));
  }
  if (fileErr) throw new Error(fileErr.message);

  return stateId;
}

async function ensureCasBytes(input: {
  userId: string;
  sha256: string;
  byteSize: number;
  bytes: Uint8Array;
  mime: string;
}): Promise<{ storagePath: string; casObjectId: string | null }> {
  const existing = await resolveCasObject({
    userId: input.userId,
    sha256: input.sha256,
    byteSize: input.byteSize,
  });

  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("Service role unavailable for tip CAD");

  // If cas_objects already registered, reuse.
  if (existing.casObjectId) return existing;

  const path = existing.storagePath || casBlobStorageObjectPath(input.userId, input.sha256);
  const { error: upErr } = await admin.storage
    .from("state-files")
    .upload(path, input.bytes, {
      contentType: input.mime,
      upsert: true,
    });
  if (upErr && !/already exists|Duplicate|resource already/i.test(upErr.message || "")) {
    throw new Error(upErr.message);
  }

  const casObjectId = crypto.randomUUID();
  const { error: insErr } = await admin.from("cas_objects").insert({
    id: casObjectId,
    owner_user_id: input.userId,
    hash_algo: "sha256",
    blob_hash: input.sha256,
    byte_size: input.byteSize,
    storage_path: path,
    mime_type: input.mime,
  });
  if (insErr) {
    const msg = String(insErr.message || "");
    if (isCasSchemaMissing(msg) || /row-level security/i.test(msg)) {
      return { storagePath: path, casObjectId: null };
    }
    if (!/duplicate key|unique/i.test(msg)) throw new Error(msg);
  }

  const again = await resolveCasObject({
    userId: input.userId,
    sha256: input.sha256,
    byteSize: input.byteSize,
  });
  return again.casObjectId ? again : { storagePath: path, casObjectId: null };
}

export async function uploadTipCadCommit(input: {
  user: User;
  projectId: string;
  bytes?: Uint8Array | null;
  casSha256?: string | null;
  byteSize?: number | null;
  filename: string;
  commitMessage?: string;
  recordId?: string | null;
  hostModelId?: string | null;
}): Promise<TipCadUploadResult> {
  void input.hostModelId;
  // Never persist vault-title-without-extension (Windows "Type: File" downloads).
  const filename = ensureCadDownloadFilename(input.filename || "tip.3dm");
  const mime = tipMime(filename);
  const bytes = input.bytes && input.bytes.byteLength > 0 ? input.bytes : null;
  const casSha = String(input.casSha256 || "").trim().toLowerCase();
  const declaredSize = Number(input.byteSize ?? 0);

  let sha256: string;
  let byteSize: number;
  let storagePath: string;
  let casObjectId: string | null;

  if (bytes) {
    if (bytes.byteLength > MAX_TIP_BYTES) {
      throw new Error(`tip CAD exceeds ${MAX_TIP_BYTES} byte limit`);
    }
    sha256 = createHash("sha256").update(bytes).digest("hex");
    byteSize = bytes.byteLength;
    const cas = await ensureCasBytes({
      userId: input.user.id,
      sha256,
      byteSize,
      bytes,
      mime,
    });
    storagePath = cas.storagePath;
    casObjectId = cas.casObjectId;
  } else if (/^[a-f0-9]{64}$/.test(casSha) && Number.isFinite(declaredSize) && declaredSize > 0) {
    if (declaredSize > MAX_TIP_BYTES) {
      throw new Error(`tip CAD exceeds ${MAX_TIP_BYTES} byte limit`);
    }
    sha256 = casSha;
    byteSize = declaredSize;
    const cas = await resolveCasObject({
      userId: input.user.id,
      sha256,
      byteSize,
    });
    storagePath = cas.storagePath || casBlobStorageObjectPath(input.user.id, sha256);
    casObjectId = cas.casObjectId;
    await assertTipBlobInStorage(storagePath);
  } else {
    throw new Error("tip CAD requires tip bytes or cas sha256 + byte_size");
  }

  // Reuse the latest tip commit with the same hash (History spam must not flood states).
  const admin = createSupabaseServiceRoleClient();
  if (admin) {
    const { data: recentStates } = await admin
      .from("states")
      .select("id")
      .eq("project_id", input.projectId)
      .order("created_at", { ascending: false })
      .limit(32);
    const stateIds = (recentStates ?? [])
      .map((s) => String((s as { id?: string }).id || "").trim())
      .filter(Boolean);
    if (stateIds.length) {
      const { data: match } = await admin
        .from("state_files")
        .select("state_id")
        .in("state_id", stateIds)
        .eq("artifact_role", "primary")
        .eq("sha256", sha256)
        .limit(1);
      const reuseId = String(
        (Array.isArray(match) && match[0]
          ? (match[0] as { state_id?: string }).state_id
          : "") || "",
      ).trim();
      if (reuseId) {
        const linked = await linkOooEventState({
          projectId: input.projectId,
          recordId: input.recordId ?? null,
          stateId: reuseId,
        }).catch(() => false);
        await setProjectTipCadPointer({
          projectId: input.projectId,
          stateId: reuseId,
          filename,
          sha256,
          byteSize,
        });
        // Touch created_at so tip stays visible in short "latest" windows too.
        try {
          await admin
            .from("states")
            .update({ created_at: new Date().toISOString() })
            .eq("id", reuseId);
        } catch {
          /* non-fatal */
        }
        return {
          stateId: reuseId,
          projectId: input.projectId,
          filename,
          byteSize,
          sha256,
          linked: Boolean(linked),
          reused: true,
        };
      }
    }
  }

  const stateId = await insertTipCadState({
    userId: input.user.id,
    projectId: input.projectId,
    filename,
    sha256,
    byteSize,
    mime,
    commitMessage: input.commitMessage || `Tip CAD ${filename}`,
    storagePath,
    casObjectId,
  });

  const linked = await linkOooEventState({
    projectId: input.projectId,
    recordId: input.recordId ?? null,
    stateId,
  }).catch(() => false);

  await setProjectTipCadPointer({
    projectId: input.projectId,
    stateId,
    filename,
    sha256,
    byteSize,
  });

  return {
    stateId,
    projectId: input.projectId,
    filename,
    byteSize,
    sha256,
    linked: Boolean(linked),
    reused: false,
  };
}
