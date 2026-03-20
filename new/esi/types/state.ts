/** State (draft/commit). Shared by UI and API. */

export type StateType = "draft" | "commit";

export type StateSource =
  | "sync_client"
  | "web_manual"
  | "api_rhino"
  | "api_other";

export type StateArtifactRole = "primary" | "preview";

export type StateLaneKey = "model" | "drawings" | "presentation" | "other";

export type StateLineageType =
  | "continues"
  | "derived_from"
  | "restores"
  | "forks_from";

export interface State {
  id: string;
  project_id: string;
  created_by: string;
  created_at: string;
  state_type: StateType;
  commit_message: string | null;
  parent_state_id: string | null;
  current: boolean;
  source: StateSource;
  lane_key?: StateLaneKey | null;
  lineage_type?: StateLineageType | null;
}

export interface StateFile {
  id: string;
  state_id: string;
  storage_path: string;
  original_filename: string;
  file_size_bytes: number;
  sha256: string;
  mime_type: string;
  artifact_role: StateArtifactRole;
  created_at: string;
  signed_url?: string | null;
}

export interface StateWithFile extends State {
  files?: StateFile[];
  original_filename?: string;
  file_size_bytes?: number;
  file_type?: string;
  draft_count_after?: number;
}
