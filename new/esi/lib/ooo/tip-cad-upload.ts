/**
 * Persist exact tip CAD (.3dm / host file) onto a vault so Chronicle Download works.
 * Prefer CAS presign + hash-only commit (Rhino / Desktop) so large sheets bypass Vercel body limits.
 */

import { createHash } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { createCommitState, storageDownloadFilename } from "@/lib/db/states";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";

const MAX_TIP_BYTES = 80 * 1024 * 1024;

export type TipCadUploadResult = {
  stateId: string;
  filename: string;
  byteSize: number;
  sha256: string;
};

function fileFromBytes(bytes: Uint8Array, filename: string, mimeType: string): File {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new File([copy], filename, { type: mimeType || "application/octet-stream" });
}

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
}): Promise<void> {
  const recordId = input.recordId?.trim();
  if (!recordId) return;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return;

  const { data: updated, error } = await admin
    .from("ooo_events")
    .update({ state_id: input.stateId })
    .eq("project_id", input.projectId)
    .eq("client_event_id", recordId)
    .select("id");

  if (error) return;
  if (updated?.length) return;

  // Moment row not mirrored yet: still stamp so the next chronicle sync can join.
  await admin.from("ooo_events").insert({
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
}

export async function uploadTipCadCommit(input: {
  user: User;
  projectId: string;
  /** Raw tip bytes (small files / legacy multipart). Prefer casSha256 for large sheets. */
  bytes?: Uint8Array | null;
  /** When set with byteSize, commit by existing CAS object (no body through Vercel). */
  casSha256?: string | null;
  byteSize?: number | null;
  filename: string;
  commitMessage?: string;
  recordId?: string | null;
  hostModelId?: string | null;
}): Promise<TipCadUploadResult> {
  const filename = storageDownloadFilename(input.filename || "tip.3dm");
  const mime = tipMime(filename);
  const bytes = input.bytes && input.bytes.byteLength > 0 ? input.bytes : null;
  const casSha = String(input.casSha256 || "").trim().toLowerCase();
  const declaredSize = Number(input.byteSize ?? 0);

  let sha256: string;
  let byteSize: number;
  let primaryFile: {
    file?: File | null;
    sha256: string;
    hashAlgo?: "sha256" | null;
    byteSize?: number | null;
    filename?: string | null;
    mimeType?: string | null;
  };

  if (bytes) {
    if (bytes.byteLength > MAX_TIP_BYTES) {
      throw new Error(`tip CAD exceeds ${MAX_TIP_BYTES} byte limit`);
    }
    sha256 = createHash("sha256").update(bytes).digest("hex");
    byteSize = bytes.byteLength;
    primaryFile = {
      file: fileFromBytes(bytes, filename, mime),
      sha256,
      filename,
      mimeType: mime,
      byteSize,
    };
  } else if (/^[a-f0-9]{64}$/.test(casSha) && Number.isFinite(declaredSize) && declaredSize > 0) {
    if (declaredSize > MAX_TIP_BYTES) {
      throw new Error(`tip CAD exceeds ${MAX_TIP_BYTES} byte limit`);
    }
    sha256 = casSha;
    byteSize = declaredSize;
    primaryFile = {
      sha256,
      hashAlgo: "sha256",
      byteSize,
      filename,
      mimeType: mime,
    };
  } else {
    throw new Error("tip CAD requires tip bytes or cas sha256 + byte_size");
  }

  const state = await createCommitState(input.user, {
    projectId: input.projectId,
    commitMessage: (input.commitMessage || `Tip CAD ${filename}`).slice(0, 500),
    laneKey: "model",
    oooVersion: "echo",
    hostModelId: input.hostModelId ?? null,
    primaryFile,
  });

  await linkOooEventState({
    projectId: input.projectId,
    recordId: input.recordId ?? null,
    stateId: state.id,
  }).catch(() => {});

  return {
    stateId: state.id,
    filename,
    byteSize,
    sha256,
  };
}
