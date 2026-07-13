/**
 * ORWD training store — persist per-vault pattern models + Future training blobs.
 * @see supabase/migrations/20260710120000_ooo_orwd_training_store.sql
 * @see docs/ooo-orwd-pattern-learning.md
 */

import { createHash } from "crypto";
import { createSupabaseServerClient } from "@/lib/db/server";
import type { OrwdVaultPatternModel } from "@/lib/ooo/orwd-pattern-train";
import { ORWD_PATTERN_MODEL_VERSION } from "@/lib/ooo/orwd-pattern-train";

export type OrwdLearningLane =
  | "bigram-v0"
  | "change-summary-v1"
  | "embedding-v2"
  | "outcome-v3"
  | "other";

export type OrwdTrainingBlobKind =
  | "pattern_model_json"
  | "embedding_index"
  | "descriptor_shard"
  | "example_pack"
  | "weight_shard"
  | "other";

function sha256Json(value: unknown): string {
  const body = JSON.stringify(value);
  return `sha256:${createHash("sha256").update(body, "utf8").digest("hex")}`;
}

function byteLengthOfJson(value: unknown): number {
  return Buffer.byteLength(JSON.stringify(value), "utf8");
}

function isMissingRelation(message: string): boolean {
  return /ooo_orwd_|relation|does not exist/i.test(message);
}

/** Upsert the latest trained pattern model for a vault/project (v0 stores JSON inline). */
export async function upsertOrwdPatternModel(input: {
  projectId: string;
  model: OrwdVaultPatternModel;
  userId?: string | null;
  vaultId?: string | null;
  sourceHeadRecordId?: string | null;
  learningLane?: OrwdLearningLane;
}): Promise<{ id: string | null; persisted: boolean }> {
  const supabase = await createSupabaseServerClient();
  const learningLane = input.learningLane ?? "bigram-v0";
  const contentHash = sha256Json(input.model);
  const byteLength = byteLengthOfJson(input.model);

  const { data: blob, error: blobErr } = await supabase
    .from("ooo_orwd_training_blobs")
    .upsert(
      {
        content_hash: contentHash,
        byte_length: byteLength,
        mime_type: "application/json",
        kind: "pattern_model_json" satisfies OrwdTrainingBlobKind,
        storage_backend: "inline_jsonb",
        inline_json: input.model,
        storage_path: null,
        cas_object_id: null,
      },
      { onConflict: "content_hash" },
    )
    .select("id")
    .maybeSingle();

  if (blobErr) {
    if (isMissingRelation(blobErr.message)) return { id: null, persisted: false };
    throw new Error(blobErr.message);
  }

  const { data: row, error } = await supabase
    .from("ooo_orwd_pattern_models")
    .upsert(
      {
        project_id: input.projectId,
        vault_id: input.vaultId ?? null,
        model_version: input.model.version,
        learning_lane: learningLane,
        status: "ready",
        history_count: input.model.history_count,
        transition_count: input.model.transition_count,
        model_json: input.model,
        blob_id: blob?.id ?? null,
        trained_at: input.model.trained_at,
        trained_by_user_id: input.userId ?? null,
        source_head_record_id: input.sourceHeadRecordId ?? null,
        consent_scope: "internal_model_training",
        metadata: {
          top_level: "orwd-future",
          pattern_model_version: ORWD_PATTERN_MODEL_VERSION,
        },
        updated_at: new Date().toISOString(),
      },
      { onConflict: "project_id,model_version" },
    )
    .select("id")
    .maybeSingle();

  if (error) {
    if (isMissingRelation(error.message)) return { id: null, persisted: false };
    throw new Error(error.message);
  }

  return { id: row?.id ?? null, persisted: true };
}

/** Load the latest ready pattern model for a project (prefer matching model_version). */
export async function loadOrwdPatternModel(
  projectId: string,
  modelVersion: string = ORWD_PATTERN_MODEL_VERSION,
): Promise<OrwdVaultPatternModel | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_orwd_pattern_models")
    .select("model_json, status, trained_at")
    .eq("project_id", projectId)
    .eq("model_version", modelVersion)
    .eq("status", "ready")
    .maybeSingle();

  if (error) {
    if (isMissingRelation(error.message)) return null;
    throw new Error(error.message);
  }
  if (!data?.model_json) return null;
  return data.model_json as OrwdVaultPatternModel;
}

/** Register a Future training blob (embeddings / weight shards) without inline JSON. */
export async function registerOrwdTrainingBlob(input: {
  contentHash: string;
  byteLength: number;
  kind: OrwdTrainingBlobKind;
  mimeType?: string;
  storageBackend?: "supabase_storage" | "cas_objects" | "external";
  storagePath?: string | null;
  casObjectId?: string | null;
  inlineJson?: unknown | null;
}): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_orwd_training_blobs")
    .upsert(
      {
        content_hash: input.contentHash.startsWith("sha256:")
          ? input.contentHash
          : `sha256:${input.contentHash}`,
        byte_length: input.byteLength,
        mime_type: input.mimeType ?? "application/octet-stream",
        kind: input.kind,
        storage_backend: input.inlineJson != null ? "inline_jsonb" : (input.storageBackend ?? "supabase_storage"),
        inline_json: input.inlineJson ?? null,
        storage_path: input.storagePath ?? null,
        cas_object_id: input.casObjectId ?? null,
      },
      { onConflict: "content_hash" },
    )
    .select("id")
    .maybeSingle();

  if (error) {
    if (isMissingRelation(error.message)) return null;
    throw new Error(error.message);
  }
  return data?.id ?? null;
}

/** Append a suggest/Land outcome example for Future ranking fine-tune. */
export async function insertOrwdTrainingExample(input: {
  projectId: string;
  modelVersion?: string;
  vaultId?: string | null;
  exampleKind?:
    | "chronicle_frame"
    | "suggest_outcome"
    | "land_accept"
    | "land_reject"
    | "descriptor_pair"
    | "other";
  prevRecordId?: string | null;
  nextRecordId?: string | null;
  prevToken?: string | null;
  nextToken?: string | null;
  outcome?: "accept" | "reject" | "ignore" | "land" | null;
  evidence?: Record<string, unknown>;
  blobId?: string | null;
  actorUserId?: string | null;
}): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("ooo_orwd_training_examples")
    .insert({
      project_id: input.projectId,
      vault_id: input.vaultId ?? null,
      model_version: input.modelVersion ?? ORWD_PATTERN_MODEL_VERSION,
      example_kind: input.exampleKind ?? "suggest_outcome",
      prev_record_id: input.prevRecordId ?? null,
      next_record_id: input.nextRecordId ?? null,
      prev_token: input.prevToken ?? null,
      next_token: input.nextToken ?? null,
      outcome: input.outcome ?? null,
      evidence: input.evidence ?? {},
      blob_id: input.blobId ?? null,
      actor_user_id: input.actorUserId ?? null,
    })
    .select("id")
    .maybeSingle();

  if (error) {
    if (isMissingRelation(error.message)) return null;
    throw new Error(error.message);
  }
  return data?.id ?? null;
}
