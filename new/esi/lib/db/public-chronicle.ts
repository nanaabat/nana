import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { createSignedUrlForStoragePath } from "@/lib/db/states";
import { designFileKind } from "@/lib/utils/file-kind";
import { getInlinePreviewFile, getStateTitle } from "@/lib/utils/state-display";
import type { StateWithFile } from "@/types/state";

export type PublicChronicleFrame = {
  stateId: string;
  label: string;
  previewUrl: string | null;
  previewKind: "image" | "video" | "none";
  createdAt: string;
  index: number;
  filename?: string;
  ext?: string;
  fileKind?: string;
  isLatest?: boolean;
};

const STATE_SELECT = `id, project_id, created_at, state_type, commit_message, state_files(id, storage_path, original_filename, mime_type, artifact_role)`;

function normalizeState(row: Record<string, unknown>): StateWithFile {
  const files = Array.isArray(row.state_files)
    ? (row.state_files as Record<string, unknown>[]).map((f) => ({
        id: String(f.id),
        state_id: String(row.id),
        storage_path: String(f.storage_path ?? ""),
        resolved_storage_path: null,
        original_filename: String(f.original_filename ?? ""),
        source_relative_path: null,
        hash_algo: null,
        canonical_hash: null,
        semantic_hash: null,
        cas_object_id: null,
        file_size_bytes: 0,
        sha256: "",
        mime_type: String(f.mime_type ?? ""),
        artifact_role: f.artifact_role as "primary" | "preview" | "other",
        created_at: "",
        signed_url: null,
      }))
    : [];

  return {
    id: String(row.id),
    project_id: String(row.project_id),
    created_by: "",
    created_at: String(row.created_at),
    state_type: "commit",
    commit_message: row.commit_message != null ? String(row.commit_message) : null,
    branch_name: null,
    parent_state_id: null,
    current: false,
    source: "web_manual",
    lane_key: null,
    lineage_type: null,
    ooo_version: null,
    files,
  };
}

/** Public vault chronicle frames for feed timelapse (public projects only). */
export async function listPublicChronicleFrames(
  projectId: string,
  limit = 32,
): Promise<PublicChronicleFrame[]> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return [];

  const { data: project } = await admin
    .from("projects")
    .select("id, visibility")
    .eq("id", projectId)
    .maybeSingle();

  if (!project || project.visibility !== "public") return [];

  const { data, error } = await admin
    .from("states")
    .select(STATE_SELECT)
    .eq("project_id", projectId)
    .eq("state_type", "commit")
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error || !data?.length) return [];

  const frames: PublicChronicleFrame[] = [];

  for (let i = 0; i < data.length; i++) {
    const state = normalizeState(data[i] as Record<string, unknown>);
    const preview = getInlinePreviewFile(state);
    const filename = state.original_filename ?? preview?.original_filename ?? undefined;
    const { ext, label: fileKind } = designFileKind(filename);
    let previewUrl: string | null = null;
    let previewKind: PublicChronicleFrame["previewKind"] = "none";

    if (preview?.storage_path) {
      previewUrl = await createSignedUrlForStoragePath(preview.storage_path);
      if (preview.mime_type.startsWith("video/")) previewKind = "video";
      else if (preview.mime_type.startsWith("image/") || previewUrl) previewKind = "image";
    }

    frames.push({
      stateId: state.id,
      label: getStateTitle(state),
      previewUrl,
      previewKind,
      createdAt: state.created_at,
      index: i + 1,
      filename,
      ext,
      fileKind,
      isLatest: i === data.length - 1,
    });
  }

  return frames;
}
