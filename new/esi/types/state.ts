/** State (draft/commit). Shared by UI and API. */

export type StateType = "draft" | "commit";

export type StateSource =
  | "sync_client"
  | "web_manual"
  | "api_rhino"
  | "api_other";

export type StateArtifactRole = "primary" | "preview" | "other";

export type StateLaneKey = "model" | "drawings" | "presentation" | "other";

export type StateLineageType =
  | "continues"
  | "derived_from"
  | "restores"
  | "forks_from"
  | "rejoins_from";

export type OooVersion =
  | "auto"
  | "moment"
  | "echo"
  | "trace"
  | "snapshot"
  | "chronicle";

export interface State {
  id: string;
  project_id: string;
  created_by: string;
  created_at: string;
  state_type: StateType;
  commit_message: string | null;
  branch_name?: string | null;
  parent_state_id: string | null;
  current: boolean;
  source: StateSource;
  lane_key?: StateLaneKey | null;
  lineage_type?: StateLineageType | null;
  ooo_version?: OooVersion | null;
}

export interface StateFile {
  id: string;
  state_id: string;
  storage_path: string;
  resolved_storage_path?: string | null;
  original_filename: string;
  source_relative_path?: string | null;
  hash_algo?: "sha256" | null;
  canonical_hash?: string | null;
  semantic_hash?: string | null;
  cas_object_id?: string | null;
  file_size_bytes: number;
  sha256: string;
  mime_type: string;
  artifact_role: StateArtifactRole;
  created_at: string;
  signed_url?: string | null;
}

export type PreviewJobStatus =
  | "pending"
  | "processing"
  | "ready"
  | "degraded"
  | "failed";

export interface StatePreviewJob {
  id: string;
  state_id: string;
  project_id: string;
  source_file_id: string | null;
  status: PreviewJobStatus;
  source_ext: string | null;
  source_mime_type: string | null;
  lane_key: StateLaneKey | null;
  generator_targets: string[];
  manifest: Record<string, unknown>;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface StateWithFile extends State {
  files?: StateFile[];
  original_filename?: string;
  file_size_bytes?: number;
  file_type?: string;
  draft_count_after?: number;
  preview_job?: StatePreviewJob | null;
}
