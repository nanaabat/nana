import { createSupabaseServerClient } from "@/lib/db/server";
import type { LaneKey } from "@/lib/import/lane-mapping";

export interface ImportIntentFileRow {
  relative_path: string;
  filename: string;
  extension: string;
  lane: LaneKey;
  confidence: number;
  reasons: string[];
}

export interface CreateImportIntentInput {
  projectId: string;
  userId: string;
  sourceFolderName: string | null;
  files: ImportIntentFileRow[];
  warnings: string[];
}

export async function createImportIntent(input: CreateImportIntentInput): Promise<string> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("project_commit_intents")
    .insert({
      project_id: input.projectId,
      created_by: input.userId,
      source_folder_name: input.sourceFolderName,
      files_json: input.files,
      warnings_json: input.warnings,
      status: "staged",
    })
    .select("id")
    .single();
  if (error || !data?.id) throw new Error(error?.message ?? "Failed to create import intent");
  return String(data.id);
}

export async function getImportIntent(intentId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("project_commit_intents")
    .select("id, project_id, created_by, status, source_folder_name, files_json, warnings_json")
    .eq("id", intentId)
    .single();
  if (error || !data) return null;
  return data as {
    id: string;
    project_id: string;
    created_by: string;
    status: "staged" | "sealed";
    source_folder_name: string | null;
    files_json: ImportIntentFileRow[];
    warnings_json: string[];
  };
}

export async function markImportIntentSealed(intentId: string, stateId: string) {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("project_commit_intents")
    .update({ status: "sealed", sealed_state_id: stateId, sealed_at: new Date().toISOString() })
    .eq("id", intentId);
  if (error) throw new Error(error.message);
}

export async function updateProjectPointers(input: {
  projectId: string;
  laneHeads: Partial<Record<LaneKey, string>>;
  currentStateId?: string | null;
}) {
  const supabase = await createSupabaseServerClient();
  const payload: Record<string, string> = {};
  if (input.laneHeads.model) payload.lane_head_model_state_id = input.laneHeads.model;
  if (input.laneHeads.drawings) payload.lane_head_drawings_state_id = input.laneHeads.drawings;
  if (input.laneHeads.presentation) payload.lane_head_presentation_state_id = input.laneHeads.presentation;
  if (input.laneHeads.other) payload.lane_head_other_state_id = input.laneHeads.other;
  if (input.currentStateId) payload.current_build_state_id = input.currentStateId;
  if (!Object.keys(payload).length) return;
  const { error } = await supabase.from("project_refs").upsert({
    project_id: input.projectId,
    ...payload,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

export async function getProjectPointers(projectId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("project_refs")
    .select(
      "project_id, current_build_state_id, lane_head_model_state_id, lane_head_drawings_state_id, lane_head_presentation_state_id, lane_head_other_state_id, updated_at"
    )
    .eq("project_id", projectId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
