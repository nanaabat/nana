import { createSupabaseServerClient } from "@/lib/db/server";
import type {
  State,
  StateArtifactRole,
  StateFile,
  StateLaneKey,
  StateLineageType,
  StateWithFile,
} from "@/types/state";
import type { User } from "@supabase/supabase-js";
import type { ProjectWithMeta } from "@/types/project";
import type { OooMoment, OooTimelineLane } from "@/types/ooo-moment";
import { listVaultLinksForUser } from "@/lib/db/ooo-vault-links";
import { listOooMoments, listOooLanes } from "@/lib/db/ooo-moments";

export type StudioVaultChronicle = {
  project: Pick<
    ProjectWithMeta,
    "id" | "title" | "slug" | "state_count" | "last_state_at" | "visibility"
  >;
  /** File-based checkpoints (upload / sync). */
  states: StateWithFile[];
  /** OOO vault id when linked from Rhino — same memory as Core. */
  ooo_vault_id?: string | null;
  /** Live moments mirrored from OOO records (Rhino capture). */
  ooo_moments?: OooMoment[];
  /** Branch lanes for Time Machine. */
  ooo_lanes?: OooTimelineLane[];
};

const STORAGE_BUCKET = "state-files";
const VALID_LINEAGE_TYPES: StateLineageType[] = [
  "continues",
  "derived_from",
  "restores",
  "forks_from",
];
const STATE_SELECT =
  "id, project_id, created_by, created_at, state_type, commit_message, parent_state_id, current, source, lane_key, lineage_type, state_files(id, state_id, storage_path, original_filename, file_size_bytes, sha256, mime_type, artifact_role, created_at)";

function normalizeLineageType(value: unknown): StateLineageType | null {
  if (typeof value !== "string") return null;
  return VALID_LINEAGE_TYPES.includes(value as StateLineageType)
    ? (value as StateLineageType)
    : null;
}

function normalizeStateRow(row: Record<string, unknown>): StateWithFile {
  const files = Array.isArray(row.state_files)
    ? (row.state_files as Record<string, unknown>[]).map(normalizeStateFileRow)
    : [];
  const primary = files.find((f) => f.artifact_role === "primary");
  return {
    id: String(row.id),
    project_id: String(row.project_id),
    created_by: String(row.created_by),
    created_at: String(row.created_at),
    state_type: row.state_type as State["state_type"],
    commit_message: row.commit_message != null ? String(row.commit_message) : null,
    parent_state_id: row.parent_state_id != null ? String(row.parent_state_id) : null,
    current: Boolean(row.current),
    source: row.source as State["source"],
    lane_key:
      row.lane_key != null ? (String(row.lane_key) as StateLaneKey) : null,
    lineage_type: normalizeLineageType(row.lineage_type),
    files,
    original_filename: primary?.original_filename,
    file_size_bytes: primary?.file_size_bytes,
    file_type: primary?.mime_type,
  };
}

function normalizeStateFileRow(row: Record<string, unknown>): StateFile {
  return {
    id: String(row.id),
    state_id: String(row.state_id),
    storage_path: String(row.storage_path),
    original_filename: String(row.original_filename),
    file_size_bytes: Number(row.file_size_bytes ?? 0),
    sha256: String(row.sha256 ?? ""),
    mime_type: String(row.mime_type ?? ""),
    artifact_role: row.artifact_role as StateArtifactRole,
    created_at: String(row.created_at),
    signed_url: null,
  };
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-");
}

function isBrowserPreviewableMimeType(mimeType: string): boolean {
  return mimeType.startsWith("image/") || mimeType === "application/pdf";
}

async function signInlineAssetUrls(states: StateWithFile[]): Promise<StateWithFile[]> {
  const supabase = await createSupabaseServerClient();
  const out: StateWithFile[] = [];
  for (const state of states) {
    const files = await Promise.all(
      (state.files ?? []).map(async (file) => {
        const shouldSign =
          file.artifact_role === "preview" ||
          (file.artifact_role === "primary" && isBrowserPreviewableMimeType(file.mime_type));
        if (!shouldSign) return file;
        const { data } = await supabase.storage
          .from(STORAGE_BUCKET)
          .createSignedUrl(file.storage_path, 60 * 15);
        return {
          ...file,
          signed_url: data?.signedUrl ?? null,
        };
      })
    );
    out.push({
      ...state,
      files,
    });
  }
  return out;
}

export async function listStatesForProject(projectId: string): Promise<StateWithFile[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("states")
    .select(STATE_SELECT)
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to list states: ${error.message}`);
  }

  const rows = (data ?? []) as Record<string, unknown>[];
  const states = rows.map(normalizeStateRow);
  return signInlineAssetUrls(states);
}

export async function getStateById(stateId: string): Promise<StateWithFile | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("states")
    .select(STATE_SELECT)
    .eq("id", stateId)
    .single();
  if (error || !data) return null;
  const [state] = await signInlineAssetUrls([normalizeStateRow(data as Record<string, unknown>)]);
  return state ?? null;
}

export async function markStateCurrent(stateId: string, ownerId: string): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  const state = await getStateById(stateId);
  if (!state) return false;
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, owner_id")
    .eq("id", state.project_id)
    .eq("owner_id", ownerId)
    .single();
  if (projectError || !project) return false;

  const { error: unsetError } = await supabase
    .from("states")
    .update({ current: false })
    .eq("project_id", state.project_id)
    .eq("current", true);
  if (unsetError) throw new Error(unsetError.message);

  const { error: setError } = await supabase
    .from("states")
    .update({ current: true })
    .eq("id", stateId);
  if (setError) throw new Error(setError.message);
  return true;
}

export async function getSignedDownloadUrl(
  stateId: string,
  role: StateArtifactRole = "primary"
): Promise<{ url: string; filename: string } | null> {
  const supabase = await createSupabaseServerClient();
  const state = await getStateById(stateId);
  if (!state) return null;
  const file =
    (state.files ?? []).find((f) => f.artifact_role === role) ??
    (state.files ?? [])[0];
  if (!file) return null;
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(file.storage_path, 60 * 5, {
      download: file.original_filename,
    });
  if (error || !data?.signedUrl) {
    throw new Error(error?.message ?? "Failed to create download URL");
  }
  return { url: data.signedUrl, filename: file.original_filename };
}

export async function createCommitState(
  user: User,
  input: {
    projectId: string;
    commitMessage: string;
    laneKey?: StateLaneKey | null;
    parentStateId?: string | null;
    lineageType?: StateLineageType | null;
    primaryFile: {
      file: File;
      sha256: string;
    };
    previewFile?: {
      file: File;
      sha256: string;
    } | null;
  }
): Promise<StateWithFile> {
  const supabase = await createSupabaseServerClient();
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("id, owner_id, state_count, storage_bytes")
    .eq("id", input.projectId)
    .eq("owner_id", user.id)
    .single();

  if (projectError || !project) {
    throw new Error("Project not found or you do not have access.");
  }

  let validatedParentStateId: string | null = null;
  if (input.parentStateId) {
    const { data: parentState, error: parentError } = await supabase
      .from("states")
      .select("id")
      .eq("id", input.parentStateId)
      .eq("project_id", input.projectId)
      .maybeSingle();
    if (parentError) {
      throw new Error(parentError.message);
    }
    if (!parentState) {
      throw new Error("Selected source state was not found for this project.");
    }
    validatedParentStateId = String(parentState.id);
  } else {
    const { data: currentState, error: currentStateError } = await supabase
      .from("states")
      .select("id")
      .eq("project_id", input.projectId)
      .eq("current", true)
      .maybeSingle();
    if (currentStateError) {
      throw new Error(currentStateError.message);
    }
    validatedParentStateId = currentState ? String(currentState.id) : null;
  }

  const lineageType = validatedParentStateId
    ? (input.lineageType ?? "continues")
    : null;

  const stateId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const uploadedPaths: string[] = [];

  const primaryName = sanitizeFilename(input.primaryFile.file.name);
  const primaryPath = `${user.id}/${input.projectId}/${stateId}/primary-${primaryName}`;

  const preview =
    input.previewFile?.file && input.previewFile.sha256
      ? {
          name: sanitizeFilename(input.previewFile.file.name),
          file: input.previewFile.file,
          sha256: input.previewFile.sha256,
        }
      : null;
  const previewPath = preview
    ? `${user.id}/${input.projectId}/${stateId}/preview-${preview.name}`
    : null;

  try {
    const primaryBuffer = await input.primaryFile.file.arrayBuffer();
    const { error: uploadPrimaryError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(primaryPath, primaryBuffer, {
        contentType: input.primaryFile.file.type || "application/octet-stream",
        upsert: false,
      });
    if (uploadPrimaryError) throw new Error(uploadPrimaryError.message);
    uploadedPaths.push(primaryPath);

    if (preview && previewPath) {
      const previewBuffer = await preview.file.arrayBuffer();
      const { error: uploadPreviewError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(previewPath, previewBuffer, {
          contentType: preview.file.type || "application/octet-stream",
          upsert: false,
        });
      if (uploadPreviewError) throw new Error(uploadPreviewError.message);
      uploadedPaths.push(previewPath);
    }

    const { error: unsetError } = await supabase
      .from("states")
      .update({ current: false })
      .eq("project_id", input.projectId)
      .eq("current", true);
    if (unsetError) throw new Error(unsetError.message);

    const { error: insertStateError } = await supabase.from("states").insert({
      id: stateId,
      project_id: input.projectId,
      created_by: user.id,
      state_type: "commit",
      commit_message: input.commitMessage.trim(),
      parent_state_id: validatedParentStateId,
      current: true,
      source: "web_manual",
      lane_key: input.laneKey ?? null,
      lineage_type: lineageType,
    });
    if (insertStateError) throw new Error(insertStateError.message);

    const filesToInsert: Array<{
      id: string;
      state_id: string;
      storage_path: string;
      original_filename: string;
      file_size_bytes: number;
      sha256: string;
      mime_type: string;
      artifact_role: "primary" | "preview";
    }> = [
      {
        id: crypto.randomUUID(),
        state_id: stateId,
        storage_path: primaryPath,
        original_filename: input.primaryFile.file.name,
        file_size_bytes: input.primaryFile.file.size,
        sha256: input.primaryFile.sha256,
        mime_type: input.primaryFile.file.type || "application/octet-stream",
        artifact_role: "primary" as const,
      },
    ];

    if (preview && previewPath) {
      filesToInsert.push({
        id: crypto.randomUUID(),
        state_id: stateId,
        storage_path: previewPath,
        original_filename: preview.file.name,
        file_size_bytes: preview.file.size,
        sha256: preview.sha256,
        mime_type: preview.file.type || "application/octet-stream",
        artifact_role: "preview" as const,
      });
    }

    const { error: insertFilesError } = await supabase
      .from("state_files")
      .insert(filesToInsert);
    if (insertFilesError) throw new Error(insertFilesError.message);

    const storageBytes =
      Number(project.storage_bytes ?? 0) +
      filesToInsert.reduce((sum, f) => sum + f.file_size_bytes, 0);
    const stateCount = Number(project.state_count ?? 0) + 1;
    const { error: updateProjectError } = await supabase
      .from("projects")
      .update({
        last_state_at: nowIso,
        state_count: stateCount,
        storage_bytes: storageBytes,
        updated_at: nowIso,
      })
      .eq("id", input.projectId)
      .eq("owner_id", user.id);
    if (updateProjectError) throw new Error(updateProjectError.message);

    const state = await getStateById(stateId);
    if (!state) throw new Error("State created but could not be loaded.");
    return state;
  } catch (e) {
    if (uploadedPaths.length > 0) {
      await supabase.storage.from(STORAGE_BUCKET).remove(uploadedPaths);
    }
    await supabase.from("state_files").delete().eq("state_id", stateId);
    await supabase.from("states").delete().eq("id", stateId);
    throw e;
  }
}

export async function listStudioChronicleForUser(user: User): Promise<StudioVaultChronicle[]> {
  const supabase = await createSupabaseServerClient();
  const vaultLinks = await listVaultLinksForUser(user.id);
  const linkedProjectIds = new Set(vaultLinks.map((l) => l.esi_project_id));

  const { data: projectRows, error: projectError } = await supabase
    .from("projects")
    .select("id, title, slug, state_count, last_state_at, visibility")
    .eq("owner_id", user.id)
    .order("last_state_at", { ascending: false, nullsFirst: false });

  if (projectError) {
    throw new Error(`Failed to list vaults: ${projectError.message}`);
  }

  const projects = (projectRows ?? []) as Record<string, unknown>[];
  const relevantProjects = projects.filter(
    (row) => Number(row.state_count ?? 0) > 0 || linkedProjectIds.has(String(row.id))
  );

  if (relevantProjects.length === 0) return [];

  const projectIds = relevantProjects.map((row) => String(row.id));
  const { data: stateRows, error: stateError } = await supabase
    .from("states")
    .select(STATE_SELECT)
    .in("project_id", projectIds)
    .order("created_at", { ascending: true });

  if (stateError) {
    throw new Error(`Failed to list states: ${stateError.message}`);
  }

  const linkByProject = new Map(vaultLinks.map((l) => [l.esi_project_id, l]));

  const statesByProject = new Map<string, StateWithFile[]>();
  for (const row of (stateRows ?? []) as Record<string, unknown>[]) {
    const state = normalizeStateRow(row);
    const bucket = statesByProject.get(state.project_id) ?? [];
    bucket.push(state);
    statesByProject.set(state.project_id, bucket);
  }

  const signedByProject = new Map<string, StateWithFile[]>();
  for (const [projectId, states] of statesByProject) {
    signedByProject.set(projectId, await signInlineAssetUrls(states));
  }

  const results: StudioVaultChronicle[] = [];
  for (const row of relevantProjects) {
    const id = String(row.id);
    const link = linkByProject.get(id);
    let ooo_moments: OooMoment[] = [];
    let ooo_lanes: OooTimelineLane[] = [];
    if (link) {
      ooo_moments = await listOooMoments(link.vault_id);
      ooo_lanes = await listOooLanes(link.vault_id);
    }

    results.push({
      project: {
        id,
        title: String(row.title),
        slug: String(row.slug ?? ""),
        state_count: Number(row.state_count ?? 0),
        last_state_at: row.last_state_at != null ? String(row.last_state_at) : null,
        visibility: row.visibility as ProjectWithMeta["visibility"],
      },
      states: signedByProject.get(id) ?? [],
      ooo_vault_id: link?.vault_id ?? null,
      ooo_moments,
      ooo_lanes,
    });
  }

  return results.sort((a, b) => {
    const aMoments = a.ooo_moments?.length ?? 0;
    const bMoments = b.ooo_moments?.length ?? 0;
    const aScore = Math.max(a.states.length, aMoments);
    const bScore = Math.max(b.states.length, bMoments);
    return bScore - aScore;
  });
}
