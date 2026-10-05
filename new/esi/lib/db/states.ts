import { readChronicleObject } from "@/lib/db/chronicle-storage";
import { createSupabaseServerClient } from "@/lib/db/server";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { missingSchemaColumn } from "@/lib/db/schema-compat";
import { createHash } from "node:crypto";
import type {
  OooVersion,
  PreviewJobStatus,
  State,
  StateArtifactRole,
  StateFile,
  StateLaneKey,
  StateLineageType,
  StatePreviewJob,
  StateWithFile,
} from "@/types/state";
import type { User } from "@supabase/supabase-js";
import type { ProjectWithMeta } from "@/types/project";
import { buildPreviewPlan } from "@/lib/ooo/preview-planner";
import { computeCanonicalHash } from "@/lib/ooo/canonical-hash";
import { listOooChronicleBranches } from "@/lib/db/ooo-chronicle";
import { listUnifiedChronicleTimeline } from "@/lib/db/ooo-chronicle-bridge";
import { enrichFramesWithCadDownload } from "@/lib/db/chronicle-cad-download";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import { resolveStudioChronicleFocusProjectId } from "@/lib/studio/chronicle-focus";
import { objectStore } from "@/lib/storage/object-store";
import {
  inferChroniclePreviewMime,
  isChronicleInlinePreviewMime,
  pickStatePreviewFile,
  stateInlinePreviewUrl,
} from "@/lib/utils/state-display";

export type StudioVaultChronicle = {
  project: Pick<
    ProjectWithMeta,
    "id" | "title" | "slug" | "state_count" | "last_state_at" | "visibility" | "fork_parent_id"
  > & { event_count: number };
  /** Oldest → newest OOO History (primary) */
  frames: PublicChronicleFrame[];
  branches: string[];
  /** Legacy commits kept for StudioChronicle rail until fully migrated */
  states: StateWithFile[];
};

const STORAGE_BUCKET = "state-files";
const VALID_LINEAGE_TYPES: StateLineageType[] = [
  "continues",
  "derived_from",
  "restores",
  "forks_from",
  "rejoins_from",
];

export class CommitConflictError extends Error {
  expectedParentStateId: string | null;
  actualParentStateId: string | null;
  currentStateId: string | null;
  constructor(input: {
    message: string;
    expectedParentStateId: string | null;
    actualParentStateId: string | null;
    currentStateId: string | null;
  }) {
    super(input.message);
    this.name = "CommitConflictError";
    this.expectedParentStateId = input.expectedParentStateId;
    this.actualParentStateId = input.actualParentStateId;
    this.currentStateId = input.currentStateId;
  }
}
const STATE_FILES_SELECT_BASE =
  "id, state_id, storage_path, original_filename, file_size_bytes, sha256, mime_type, artifact_role, created_at";
const STATE_FILES_SELECT_WITH_REL =
  "id, state_id, storage_path, original_filename, source_relative_path, hash_algo, canonical_hash, semantic_hash, cas_object_id, file_size_bytes, sha256, mime_type, artifact_role, created_at";

/** Core columns always present; ooo_version added when the prod schema has it. */
const STATE_SELECT_CORE =
  "id, project_id, created_by, created_at, state_type, commit_message, parent_state_id, current, source, lane_key, lineage_type";

function stateSelect(
  mode: "base" | "with_rel" | "with_branch" | "with_branch_rel",
  includeOooVersion: boolean,
): string {
  const ooo = includeOooVersion ? ", ooo_version" : "";
  const branch = mode === "with_branch" || mode === "with_branch_rel" ? ", branch_name" : "";
  const files =
    mode === "with_rel" || mode === "with_branch_rel"
      ? STATE_FILES_SELECT_WITH_REL
      : STATE_FILES_SELECT_BASE;
  return `${STATE_SELECT_CORE}${branch}${ooo}, state_files(${files})`;
}

const STATE_SELECT_BASE = stateSelect("base", true);
const STATE_SELECT_WITH_REL = stateSelect("with_rel", true);
const STATE_SELECT_WITH_BRANCH = stateSelect("with_branch", true);
const STATE_SELECT_WITH_BRANCH_AND_REL = stateSelect("with_branch_rel", true);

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
    branch_name: row.branch_name != null ? String(row.branch_name) : null,
    parent_state_id: row.parent_state_id != null ? String(row.parent_state_id) : null,
    current: Boolean(row.current),
    source: row.source as State["source"],
    lane_key:
      row.lane_key != null ? (String(row.lane_key) as StateLaneKey) : null,
    lineage_type: normalizeLineageType(row.lineage_type),
    ooo_version: row.ooo_version != null ? (String(row.ooo_version) as OooVersion) : null,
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
    resolved_storage_path: null,
    original_filename: String(row.original_filename),
    source_relative_path: row.source_relative_path != null ? String(row.source_relative_path) : null,
    hash_algo: row.hash_algo != null ? (String(row.hash_algo) as "sha256") : null,
    canonical_hash: row.canonical_hash != null ? String(row.canonical_hash) : null,
    semantic_hash: row.semantic_hash != null ? String(row.semantic_hash) : null,
    cas_object_id: row.cas_object_id != null ? String(row.cas_object_id) : null,
    file_size_bytes: Number(row.file_size_bytes ?? 0),
    sha256: String(row.sha256 ?? ""),
    mime_type: String(row.mime_type ?? ""),
    artifact_role: row.artifact_role as StateArtifactRole,
    created_at: String(row.created_at),
    signed_url: null,
  };
}

function sha256HexOfBuffer(buf: ArrayBuffer): string {
  return createHash("sha256").update(Buffer.from(buf)).digest("hex");
}

function normalizePreviewJobRow(row: Record<string, unknown>): StatePreviewJob {
  return {
    id: String(row.id),
    state_id: String(row.state_id),
    project_id: String(row.project_id),
    source_file_id: row.source_file_id != null ? String(row.source_file_id) : null,
    status: String(row.status) as PreviewJobStatus,
    source_ext: row.source_ext != null ? String(row.source_ext) : null,
    source_mime_type: row.source_mime_type != null ? String(row.source_mime_type) : null,
    lane_key: row.lane_key != null ? (String(row.lane_key) as StateLaneKey) : null,
    generator_targets: Array.isArray(row.generator_targets)
      ? row.generator_targets.map((x) => String(x))
      : [],
    manifest:
      row.manifest && typeof row.manifest === "object" ? (row.manifest as Record<string, unknown>) : {},
    error_message: row.error_message != null ? String(row.error_message) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    completed_at: row.completed_at != null ? String(row.completed_at) : null,
  };
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-");
}

function isBrowserPreviewableMimeType(mimeType: string): boolean {
  return mimeType.startsWith("image/") || mimeType === "application/pdf";
}

/** Extra "other" artifacts that are clearly web-preview images (multi-view tiles, etc.). */
function isOtherRolePreviewImageArtifact(file: StateFile): boolean {
  if (file.artifact_role !== "other") return false;
  if (!isBrowserPreviewableMimeType(file.mime_type)) return false;
  const n = String(file.original_filename || "").toLowerCase();
  if (!n) return false;
  return (
    n.includes("preview") ||
    n.includes("view-") ||
    n.includes("turntable") ||
    /[._-](iso|front|side|top)\b/.test(n) ||
    /\b(iso|front|side|top)[._-]/.test(n)
  );
}

function shouldSignFileForWebPreview(file: StateFile): boolean {
  if (file.artifact_role === "preview") return true;
  if (file.artifact_role === "primary" && isBrowserPreviewableMimeType(file.mime_type)) return true;
  return isOtherRolePreviewImageArtifact(file);
}

/** Safe Content-Disposition download name (keeps extension; strips path junk). */
export function storageDownloadFilename(name: string | null | undefined): string {
  const raw = String(name || "").trim().replace(/[/\\?%*:|"<>]/g, "_");
  const base = raw.replace(/^\.+/, "").trim();
  return base || "download.bin";
}

const CAD_DOWNLOAD_EXT =
  /\.(3dm|rvt|rfa|dwg|dxf|ai|psd|indd|skp|blend|sldprt|sldasm|step|stp|iges|igs|obj|fbx|stl|gh|ghx)$/i;

/**
 * Tip CAD must download with a real extension. Echo used to store vault titles
 * (`BAA`) after stripping `.3dm`, so Windows saved Type: File and Rhino would not open it.
 */
export function ensureCadDownloadFilename(
  name: string | null | undefined,
  mime?: string | null,
): string {
  const base = storageDownloadFilename(name);
  if (base === "download.bin") return "tip.3dm";
  if (CAD_DOWNLOAD_EXT.test(base) || /\.[a-z0-9]{2,8}$/i.test(base)) return base;
  const m = String(mime || "").toLowerCase();
  if (m.includes("rhino") || m.includes("3dm") || m.includes("octet-stream") || !m) {
    return `${base}.3dm`;
  }
  return base;
}

/** Load bytes for inline Chronicle preview (preview artifact, else image primary). */
export async function loadStateInlinePreviewBytes(state: StateWithFile): Promise<{
  bytes: Uint8Array;
  mimeType: string;
} | null> {
  const preferred = pickStatePreviewFile(state);
  const candidates = [preferred, ...(state.files ?? [])].filter((file, i, all) => file && all.indexOf(file) === i);
  for (const file of candidates) {
    if (!file) continue;
    const mime = inferChroniclePreviewMime(file);
    if (!isChronicleInlinePreviewMime(mime)) continue;
    // A migrated CAS path may be missing while the original artifact still exists.
    for (const path of new Set([file.resolved_storage_path, file.storage_path])) {
      if (!path) continue;
      const bytes = await readChronicleObject(path);
      if (bytes?.length) return { bytes, mimeType: mime };
    }
  }
  return null;
}

export function isCasPlaceholderStoragePath(path: string): boolean {
  return String(path || "").trim().startsWith("cas://");
}

export async function createSignedUrlForStoragePath(
  effectiveStoragePath: string,
  options?: { download?: string | boolean }
): Promise<string | null> {
  if (isCasPlaceholderStoragePath(effectiveStoragePath)) return null;
  const raw = String(effectiveStoragePath || "").trim();
  // AWS chronicle captures use s3m: refs; serve via same-origin preview APIs, not Supabase signed URLs.
  if (raw.startsWith("s3m:") || raw.startsWith("mm:")) return null;
  const downloadOpt =
    options?.download === undefined
      ? undefined
      : typeof options.download === "string"
        ? storageDownloadFilename(options.download)
        : options.download;

  const signOpts = downloadOpt !== undefined ? { download: downloadOpt } : undefined;

  const supabase = await createSupabaseServerClient();
  const { data } = await objectStore(STORAGE_BUCKET)
    .createSignedUrl(effectiveStoragePath, 60 * 15, signOpts);
  if (data?.signedUrl) return data.signedUrl;
  const service = createSupabaseServiceRoleClient();
  if (!service) return null;
  const { data: dataSr } = await objectStore(STORAGE_BUCKET)
    .createSignedUrl(effectiveStoragePath, 60 * 15, signOpts);
  return dataSr?.signedUrl ?? null;
}

async function signInlineAssetUrls(states: StateWithFile[]): Promise<StateWithFile[]> {
  const out: StateWithFile[] = [];
  for (const state of states) {
    const files = await Promise.all(
      (state.files ?? []).map(async (file) => {
        const shouldSign = shouldSignFileForWebPreview(file);
        if (!shouldSign) return file;
        const effectiveStoragePath = String(file.resolved_storage_path || file.storage_path || "");
        if (!effectiveStoragePath) return file;
        const signedUrl = await createSignedUrlForStoragePath(effectiveStoragePath);
        return {
          ...file,
          signed_url: signedUrl,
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

async function loadCasStoragePathMap(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: { from: (table: string) => any },
  ids: string[],
): Promise<Map<string, string>> {
  const byId = new Map<string, string>();
  if (!ids.length) return byId;
  const { data, error } = await supabase
    .from("cas_objects")
    .select("id, storage_path")
    .in("id", ids);
  if (error) {
    const msg = String(error.message || "");
    if (/cas_objects|relation .* does not exist|schema cache|PGRST/i.test(msg)) return byId;
    throw new Error(`Failed to load CAS storage paths: ${msg}`);
  }
  for (const row of (data ?? []) as Record<string, unknown>[]) {
    const id = String(row.id || "").trim();
    const p = String(row.storage_path || "").trim();
    if (id && p) byId.set(id, p);
  }
  return byId;
}

async function attachCasStoragePaths(
  states: StateWithFile[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  preferredClient?: { from: (table: string) => any },
): Promise<StateWithFile[]> {
  if (!states.length) return states;
  const ids = new Set<string>();
  for (const s of states) {
    for (const f of s.files ?? []) {
      const id = String(f.cas_object_id || "").trim();
      if (id) ids.add(id);
    }
  }
  if (!ids.size) return states;
  const session = preferredClient ?? (await createSupabaseServerClient());
  const byId = await loadCasStoragePathMap(session, [...ids]);
  const missing = [...ids].filter((id) => !byId.has(id));
  if (missing.length) {
    const admin = createSupabaseServiceRoleClient();
    if (admin && admin !== session) {
      const srPaths = await loadCasStoragePathMap(admin, missing);
      for (const [id, path] of srPaths) byId.set(id, path);
    }
  }
  return states.map((s) => ({
    ...s,
    files: (s.files ?? []).map((f) => {
      const id = String(f.cas_object_id || "").trim();
      const resolved = id ? byId.get(id) || null : null;
      const inlinePath = String(f.storage_path || "").trim();
      const effectiveResolved =
        resolved ||
        (inlinePath && !isCasPlaceholderStoragePath(inlinePath) ? inlinePath : null);
      return {
        ...f,
        resolved_storage_path: effectiveResolved,
      };
    }),
  }));
}

async function attachPreviewJobs(states: StateWithFile[]): Promise<StateWithFile[]> {
  if (!states.length) return states;
  const supabase = await createSupabaseServerClient();
  const stateIds = states.map((s) => s.id);
  const { data, error } = await supabase
    .from("state_preview_jobs")
    .select(
      "id, state_id, project_id, source_file_id, status, source_ext, source_mime_type, lane_key, generator_targets, manifest, error_message, created_at, updated_at, completed_at"
    )
    .in("state_id", stateIds)
    .order("created_at", { ascending: false });
  if (error) {
    const msg = String(error.message || "");
    if (/state_preview_jobs|relation .* does not exist|schema cache|PGRST/i.test(msg)) {
      return states.map((s) => ({ ...s, preview_job: null }));
    }
    throw new Error(`Failed to load preview jobs: ${msg}`);
  }
  const firstByState = new Map<string, StatePreviewJob>();
  for (const row of (data ?? []) as Record<string, unknown>[]) {
    const sid = String(row.state_id || "");
    if (!sid || firstByState.has(sid)) continue;
    firstByState.set(sid, normalizePreviewJobRow(row));
  }
  return states.map((s) => ({
    ...s,
    preview_job: firstByState.get(s.id) ?? null,
  }));
}

async function listStatesWithClient(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: { from: (table: string) => any },
  projectId: string,
): Promise<StateWithFile[]> {
  const runSelect = (
    mode: "base" | "with_rel" | "with_branch" | "with_branch_rel",
    includeOooVersion: boolean,
  ) =>
    supabase
      .from("states")
      .select(stateSelect(mode, includeOooVersion))
      .eq("project_id", projectId)
      .order("created_at", { ascending: false });
  let includeOoo = true;
  let { data, error } = await runSelect("with_branch_rel", includeOoo);
  let errorMessage = String(error?.message || "");
  if (missingSchemaColumn(errorMessage, "ooo_version")) {
    includeOoo = false;
    ({ data, error } = await runSelect("with_branch_rel", includeOoo));
    errorMessage = String(error?.message || "");
  }
  if (missingSchemaColumn(errorMessage, "source_relative_path")) {
    ({ data, error } = await runSelect("with_branch", includeOoo));
    errorMessage = String(error?.message || "");
  }
  if (missingSchemaColumn(errorMessage, "branch_name")) {
    ({ data, error } = await runSelect("with_rel", includeOoo));
    errorMessage = String(error?.message || "");
    if (missingSchemaColumn(errorMessage, "source_relative_path")) {
      ({ data, error } = await runSelect("base", includeOoo));
    }
  }

  if (error) {
    throw new Error(`Failed to list states: ${error.message}`);
  }

  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  const states = rows.map(normalizeStateRow);
  const withCas = await attachCasStoragePaths(states, supabase);
  const signed = await signInlineAssetUrls(withCas);
  return attachPreviewJobs(signed);
}

export async function listStatesForProject(
  projectId: string,
  options?: { userId?: string },
): Promise<StateWithFile[]> {
  const supabase = await createSupabaseServerClient();
  const viaSession = await listStatesWithClient(supabase, projectId);
  if (viaSession.length > 0 || !options?.userId) return viaSession;

  // Collaborators: states RLS is still owner-scoped; use service role after membership check.
  const { canReadProject, getProjectRole } = await import("@/lib/db/project-access");
  const role = await getProjectRole(projectId, options.userId);
  if (!canReadProject(role)) return [];
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return viaSession;
  return listStatesWithClient(admin, projectId);
}

async function fetchStateByIdWithClient(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: { from: (table: string) => any },
  stateId: string,
): Promise<StateWithFile | null> {
  const runSelect = (
    mode: "base" | "with_rel" | "with_branch" | "with_branch_rel",
    includeOooVersion: boolean,
  ) =>
    supabase
      .from("states")
      .select(stateSelect(mode, includeOooVersion))
      .eq("id", stateId)
      .single();
  let includeOoo = true;
  let { data, error } = await runSelect("with_branch_rel", includeOoo);
  let errorMessage = String(error?.message || "");
  if (missingSchemaColumn(errorMessage, "ooo_version")) {
    includeOoo = false;
    ({ data, error } = await runSelect("with_branch_rel", includeOoo));
    errorMessage = String(error?.message || "");
  }
  if (missingSchemaColumn(errorMessage, "source_relative_path")) {
    ({ data, error } = await runSelect("with_branch", includeOoo));
    errorMessage = String(error?.message || "");
  }
  if (missingSchemaColumn(errorMessage, "branch_name")) {
    ({ data, error } = await runSelect("with_rel", includeOoo));
    errorMessage = String(error?.message || "");
    if (missingSchemaColumn(errorMessage, "source_relative_path")) {
      ({ data, error } = await runSelect("base", includeOoo));
    }
  }
  if (error || !data) return null;
  const [withCas] = await attachCasStoragePaths(
    [normalizeStateRow(data as unknown as Record<string, unknown>)],
    supabase,
  );
  const [state] = await signInlineAssetUrls([withCas]);
  if (!state) return null;
  const [withPreview] = await attachPreviewJobs([state]);
  return withPreview ?? null;
}

export async function getStateById(stateId: string): Promise<StateWithFile | null> {
  const supabase = await createSupabaseServerClient();
  return fetchStateByIdWithClient(supabase, stateId);
}

/** Service-role load with CAS paths resolved (Chronicle timeline preview resolution). */
export async function getStateByIdWithResolvedFiles(stateId: string): Promise<StateWithFile | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  return fetchStateByIdWithClient(admin, stateId);
}

/**
 * Load a Chronicle state for any vault member (owner or collaborator).
 * Session RLS on states is still owner-scoped; collaborators fall back to service role
 * after getProjectRole confirms membership. LAW: shared vaults can Download / Open.
 */
export async function getStateByIdForMember(
  stateId: string,
  userId: string,
): Promise<StateWithFile | null> {
  const { canReadProject, getProjectRole } = await import("@/lib/db/project-access");
  const viaSession = await getStateById(stateId);
  if (viaSession) {
    const role = await getProjectRole(viaSession.project_id, userId);
    return canReadProject(role) ? viaSession : null;
  }
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const viaAdmin = await fetchStateByIdWithClient(admin, stateId);
  if (!viaAdmin) return null;
  const role = await getProjectRole(viaAdmin.project_id, userId);
  return canReadProject(role) ? viaAdmin : null;
}

/**
 * Chronicle inline preview: public + unlisted vaults are readable by anyone with the link.
 * Private vaults still require membership.
 */
export async function getStateForChroniclePreview(
  stateId: string,
  viewerUserId?: string | null,
): Promise<StateWithFile | null> {
  const { canAccessProjectChronicle } = await import("@/lib/db/public-chronicle");
  const admin = createSupabaseServiceRoleClient();
  const state = admin
    ? await fetchStateByIdWithClient(admin, stateId)
    : await getStateById(stateId);
  if (!state) return null;
  const allowed = await canAccessProjectChronicle(state.project_id, viewerUserId ?? null);
  return allowed ? state : null;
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

export async function getSignedDownloadUrlFromState(
  state: StateWithFile,
  role: StateArtifactRole = "primary",
): Promise<{ url: string; filename: string; byteSize: number | null } | null> {
  const file =
    (state.files ?? []).find((f) => f.artifact_role === role) ??
    (state.files ?? [])[0];
  if (!file) return null;
  const effectiveStoragePath = String(file.resolved_storage_path || file.storage_path || "").trim();
  if (!effectiveStoragePath || isCasPlaceholderStoragePath(effectiveStoragePath)) return null;
  const byteSize =
    file.file_size_bytes != null && Number.isFinite(Number(file.file_size_bytes))
      ? Number(file.file_size_bytes)
      : null;
  // Never hand out a known-empty primary (would save/open a useless file).
  if (byteSize === 0) return null;
  const filename = ensureCadDownloadFilename(file.original_filename, file.mime_type);
  // Force attachment + original name so Chronicle / Memory save house.3dm not a UUID path.
  const url = await createSignedUrlForStoragePath(effectiveStoragePath, { download: filename });
  if (!url) {
    throw new Error("Failed to create download URL");
  }
  return { url, filename, byteSize };
}

export async function getSignedDownloadUrl(
  stateId: string,
  role: StateArtifactRole = "primary",
  options?: { userId?: string },
): Promise<{ url: string; filename: string; byteSize: number | null } | null> {
  const state = options?.userId
    ? await getStateByIdForMember(stateId, options.userId)
    : await getStateById(stateId);
  if (!state) return null;
  return getSignedDownloadUrlFromState(state, role);
}

export async function createCommitState(
  user: User,
  input: {
    projectId: string;
    commitMessage: string;
    branchName?: string | null;
    laneKey?: StateLaneKey | null;
    parentStateId?: string | null;
    expectedParentStateId?: string | null;
    lineageType?: StateLineageType | null;
    oooVersion?: OooVersion | null;
    /** Active OOO product host model id at commit time (lens attribution, not actor). */
    hostModelId?: string | null;
    primaryFile: {
      file?: File | null;
      sha256: string;
      hashAlgo?: "sha256" | null;
      byteSize?: number | null;
      filename?: string | null;
      mimeType?: string | null;
      allowMissingBlob?: boolean;
      sourceRelativePath?: string | null;
    };
    previewFile?: {
      file: File;
      sha256: string;
      sourceRelativePath?: string | null;
    } | null;
    /** Additional vault paths included in this commit (OOO staging parity with Git index). */
    otherArtifacts?: Array<{
      file?: File | null;
      sha256: string;
      sourceRelativePath?: string | null;
      hashAlgo?: "sha256" | null;
      byteSize?: number | null;
      filename?: string | null;
      mimeType?: string | null;
      allowMissingBlob?: boolean;
    }>;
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
  const expectedParentStateId = input.expectedParentStateId
    ? String(input.expectedParentStateId).trim()
    : null;
  let currentStateIdForConflict: string | null = null;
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
    if (
      expectedParentStateId &&
      expectedParentStateId !== validatedParentStateId
    ) {
      throw new CommitConflictError({
        message:
          "Base changed before commit. Refresh and choose whether to continue from the latest state or fork.",
        expectedParentStateId,
        actualParentStateId: validatedParentStateId,
        currentStateId: null,
      });
    }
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
    currentStateIdForConflict = validatedParentStateId;
    if (expectedParentStateId !== null && expectedParentStateId !== validatedParentStateId) {
      throw new CommitConflictError({
        message:
          "Base changed before commit. Refresh and choose whether to continue from the latest state or fork.",
        expectedParentStateId,
        actualParentStateId: validatedParentStateId,
        currentStateId: currentStateIdForConflict,
      });
    }
  }

  const lineageType = validatedParentStateId
    ? (input.lineageType ?? "continues")
    : null;

  const stateId = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const uploadedPaths: string[] = [];
  const createdCasObjectIds: string[] = [];

  const primaryFileProvided = input.primaryFile.file instanceof File && input.primaryFile.file.size > 0;
  const primaryFilename = String(
    primaryFileProvided
      ? input.primaryFile.file!.name
      : input.primaryFile.filename || `artifact-${String(input.primaryFile.sha256 || "pending").slice(0, 12)}`
  );
  const primaryMimeType = String(
    primaryFileProvided
      ? input.primaryFile.file!.type || "application/octet-stream"
      : input.primaryFile.mimeType || "application/octet-stream"
  );
  const primaryName = sanitizeFilename(primaryFilename);
  const primaryPath = `${user.id}/${input.projectId}/${stateId}/primary-${primaryName}`;

  const preview =
    input.previewFile?.file && input.previewFile.sha256
      ? {
          name: sanitizeFilename(input.previewFile.file.name),
          file: input.previewFile.file,
          sha256: input.previewFile.sha256,
          sourceRelativePath: input.previewFile.sourceRelativePath ?? null,
        }
      : null;
  const previewPath = preview
    ? `${user.id}/${input.projectId}/${stateId}/preview-${preview.name}`
    : null;

  type CasResolved = {
    storagePath: string;
    blobHash: string;
    hashAlgo: "sha256";
    byteSize: number;
    casObjectId: string | null;
    canonicalHash: string | null;
    semanticHash: string | null;
  };

  async function resolveCasForUpload(inputFile: {
    filename: string;
    mimeType: string;
    bytes: ArrayBuffer;
    fallbackPath: string;
    providedSha?: string | null;
  }): Promise<CasResolved> {
    const hashAlgo: "sha256" = "sha256";
    const blobHash = sha256HexOfBuffer(inputFile.bytes);
    const provided = String(inputFile.providedSha || "").trim().toLowerCase();
    if (provided && provided !== "pending" && provided !== "same_as_primary" && provided !== blobHash) {
      throw new Error("File hash mismatch: upload content does not match provided sha256.");
    }
    const bytes = new Uint8Array(inputFile.bytes);
    const byteSize = bytes.byteLength;
    const canonicalHash = computeCanonicalHash({
      filename: inputFile.filename,
      mimeType: inputFile.mimeType,
      bytes,
    });
    const semanticHash = null;

    const readCas = async () =>
      supabase
        .from("cas_objects")
        .select("id, storage_path")
        .eq("owner_user_id", user.id)
        .eq("hash_algo", hashAlgo)
        .eq("blob_hash", blobHash)
        .eq("byte_size", byteSize)
        .maybeSingle();
    let { data: existingCas, error: casReadError } = await readCas();
    const casReadMsg = String(casReadError?.message || "");
    const casSchemaMissing =
      Boolean(casReadMsg) &&
      /cas_objects|relation .* does not exist|schema cache|PGRST/i.test(casReadMsg);
    if (casReadError && !casSchemaMissing) throw new Error(casReadMsg);
    if (existingCas?.id && existingCas?.storage_path) {
      return {
        storagePath: String(existingCas.storage_path),
        blobHash,
        hashAlgo,
        byteSize,
        casObjectId: String(existingCas.id),
        canonicalHash,
        semanticHash,
      };
    }

    const { error: uploadError } = await objectStore(STORAGE_BUCKET).upload(inputFile.fallbackPath, inputFile.bytes, {
      contentType: inputFile.mimeType || "application/octet-stream",
      upsert: false,
    });
    if (uploadError) throw new Error(uploadError.message);
    uploadedPaths.push(inputFile.fallbackPath);

    if (casSchemaMissing) {
      return {
        storagePath: inputFile.fallbackPath,
        blobHash,
        hashAlgo,
        byteSize,
        casObjectId: null,
        canonicalHash,
        semanticHash,
      };
    }

    const casObjectId = crypto.randomUUID();
    const { error: insertCasError } = await supabase.from("cas_objects").insert({
      id: casObjectId,
      owner_user_id: user.id,
      hash_algo: hashAlgo,
      blob_hash: blobHash,
      byte_size: byteSize,
      storage_path: inputFile.fallbackPath,
      mime_type: inputFile.mimeType || "application/octet-stream",
    });
    if (insertCasError) {
      const msg = String(insertCasError.message || "");
      const isRace = /duplicate key|unique|already exists/i.test(msg);
      if (!isRace) throw new Error(msg);
      ({ data: existingCas, error: casReadError } = await readCas());
      if (casReadError || !existingCas?.storage_path) {
        throw new Error(String(casReadError?.message || "Failed to resolve existing CAS object after race."));
      }
      return {
        storagePath: String(existingCas.storage_path),
        blobHash,
        hashAlgo,
        byteSize,
        casObjectId: String(existingCas.id),
        canonicalHash,
        semanticHash,
      };
    }
    createdCasObjectIds.push(casObjectId);
    return {
      storagePath: inputFile.fallbackPath,
      blobHash,
      hashAlgo,
      byteSize,
      casObjectId,
      canonicalHash,
      semanticHash,
    };
  }

  async function resolveCasReferenceFromHash(artifact: {
    sha256: string;
    hashAlgo?: string | null;
    byteSize?: number | null;
    allowMissingBlob?: boolean | undefined;
  }): Promise<CasResolved> {
    const hashAlgo = String(artifact.hashAlgo || "sha256").trim().toLowerCase();
    const blobHash = String(artifact.sha256 || "").trim().toLowerCase();
    if (hashAlgo !== "sha256" || !blobHash || blobHash === "pending") {
      throw new Error("Bundled artifact CAS reference is missing a valid sha256 hash.");
    }
    const expectedByteSize =
      Number.isFinite(Number(artifact.byteSize)) && Number(artifact.byteSize) > 0
        ? Number(artifact.byteSize)
        : null;
    const readQuery = supabase
      .from("cas_objects")
      .select("id, storage_path, byte_size")
      .eq("owner_user_id", user.id)
      .eq("hash_algo", "sha256")
      .eq("blob_hash", blobHash)
      .limit(1);
    const { data: casRows, error: casErr } = await (expectedByteSize
      ? readQuery.eq("byte_size", expectedByteSize)
      : readQuery);
    const casMsg = String(casErr?.message || "");
    if (casErr && !/cas_objects|relation .* does not exist|schema cache|PGRST/i.test(casMsg)) {
      throw new Error(casMsg);
    }
    const cas = Array.isArray(casRows) && casRows.length ? (casRows[0] as Record<string, unknown>) : null;
    if (cas?.id && cas?.storage_path) {
      return {
        storagePath: String(cas.storage_path),
        blobHash,
        hashAlgo: "sha256",
        byteSize: Number(cas.byte_size ?? expectedByteSize ?? 0),
        casObjectId: String(cas.id),
        canonicalHash: null,
        semanticHash: null,
      };
    }
    if (artifact.allowMissingBlob) {
      return {
        storagePath: `cas://sha256/${blobHash}`,
        blobHash,
        hashAlgo: "sha256",
        byteSize: Number(expectedByteSize || 0),
        casObjectId: null,
        canonicalHash: null,
        semanticHash: null,
      };
    }
    throw new Error("CAS object for bundled artifact hash was not found. Upload once, then commit by hash.");
  }

  async function enqueuePreviewJobBestEffort(
    stateIdValue: string,
    primaryFileId: string,
    primaryMime: string,
    sourceHash: string
  ): Promise<void> {
    const plan = buildPreviewPlan({
      filename: primaryFilename,
      mimeType: primaryMime,
      laneKey: input.laneKey ?? null,
      sourceHash,
    });
    const { error } = await supabase.from("state_preview_jobs").insert({
      id: crypto.randomUUID(),
      state_id: stateIdValue,
      project_id: input.projectId,
      source_file_id: primaryFileId,
      status: plan.status,
      source_ext: plan.source_ext,
      source_mime_type: plan.source_mime_type,
      lane_key: input.laneKey ?? null,
      generator_targets: plan.generator_targets,
      manifest: plan.manifest,
      error_message: null,
    });
    if (error) {
      const msg = String(error.message || "");
      if (/state_preview_jobs|relation .* does not exist|schema cache|PGRST/i.test(msg)) return;
      throw new Error(msg);
    }
  }

  try {
    let primaryResolved: CasResolved;
    if (primaryFileProvided) {
      const primaryBuffer = await input.primaryFile.file!.arrayBuffer();
      primaryResolved = await resolveCasForUpload({
        filename: primaryFilename,
        mimeType: primaryMimeType,
        bytes: primaryBuffer,
        fallbackPath: primaryPath,
        providedSha: input.primaryFile.sha256,
      });
    } else {
      const hashAlgo = String(input.primaryFile.hashAlgo || "sha256").trim().toLowerCase();
      const blobHash = String(input.primaryFile.sha256 || "").trim().toLowerCase();
      if (hashAlgo !== "sha256" || !blobHash || blobHash === "pending") {
        throw new Error("Primary CAS reference is missing a valid sha256 hash.");
      }
      const expectedByteSize =
        Number.isFinite(Number(input.primaryFile.byteSize)) && Number(input.primaryFile.byteSize) > 0
          ? Number(input.primaryFile.byteSize)
          : null;
      const readQuery = supabase
        .from("cas_objects")
        .select("id, storage_path, byte_size")
        .eq("owner_user_id", user.id)
        .eq("hash_algo", "sha256")
        .eq("blob_hash", blobHash)
        .limit(1);
      const { data: casRows, error: casErr } = await (expectedByteSize
        ? readQuery.eq("byte_size", expectedByteSize)
        : readQuery);
      const casMsg = String(casErr?.message || "");
      if (casErr && !/cas_objects|relation .* does not exist|schema cache|PGRST/i.test(casMsg)) {
        throw new Error(casMsg);
      }
      const cas = Array.isArray(casRows) && casRows.length ? (casRows[0] as Record<string, unknown>) : null;
      if (cas?.id && cas?.storage_path) {
        primaryResolved = {
          storagePath: String(cas.storage_path),
          blobHash,
          hashAlgo: "sha256",
          byteSize: Number(cas.byte_size ?? expectedByteSize ?? 0),
          casObjectId: String(cas.id),
          canonicalHash: null,
          semanticHash: null,
        };
      } else if (input.primaryFile.allowMissingBlob) {
        // Hash-only checkpoint: immutable metadata edge even when blob upload is deferred.
        primaryResolved = {
          storagePath: `cas://sha256/${blobHash}`,
          blobHash,
          hashAlgo: "sha256",
          byteSize: Number(expectedByteSize || 0),
          casObjectId: null,
          canonicalHash: null,
          semanticHash: null,
        };
      } else {
        throw new Error("CAS object for this primary hash was not found. Upload once, then commit by hash.");
      }
    }

    let previewResolved: CasResolved | null = null;
    if (preview && previewPath) {
      const previewBuffer = await preview.file.arrayBuffer();
      previewResolved = await resolveCasForUpload({
        filename: preview.file.name,
        mimeType: preview.file.type || "application/octet-stream",
        bytes: previewBuffer,
        fallbackPath: previewPath,
        providedSha: preview.sha256,
      });
    }

    const otherArtifactsInput = Array.isArray(input.otherArtifacts) ? input.otherArtifacts : [];
    const otherFileRows: Array<{
      id: string;
      state_id: string;
      storage_path: string;
      original_filename: string;
      source_relative_path?: string | null;
      file_size_bytes: number;
      sha256: string;
      hash_algo?: string | null;
      canonical_hash?: string | null;
      semantic_hash?: string | null;
      cas_object_id?: string | null;
      mime_type: string;
      artifact_role: "other";
    }> = [];
    const maxOther = 48;
    for (let oi = 0; oi < otherArtifactsInput.length && oi < maxOther; oi++) {
      const oa = otherArtifactsInput[oi];
      const fallbackFilename =
        (oa.file instanceof File && oa.file.name && oa.file.name.trim()) ||
        String(oa.filename || "").trim() ||
        `artifact-${oi}`;
      const safeName = sanitizeFilename(fallbackFilename);
      const otherPath = `${user.id}/${input.projectId}/${stateId}/other-${crypto.randomUUID()}-${safeName}`;
      let or: CasResolved;
      if (oa.file instanceof File && oa.file.size > 0) {
        const buf = await oa.file.arrayBuffer();
        or = await resolveCasForUpload({
          filename: safeName,
          mimeType: oa.file.type || "application/octet-stream",
          bytes: buf,
          fallbackPath: otherPath,
          providedSha: oa.sha256,
        });
      } else {
        or = await resolveCasReferenceFromHash({
          sha256: oa.sha256,
          hashAlgo: oa.hashAlgo,
          byteSize: oa.byteSize,
          allowMissingBlob: oa.allowMissingBlob,
        });
      }
      otherFileRows.push({
        id: crypto.randomUUID(),
        state_id: stateId,
        storage_path: or.storagePath,
        original_filename: safeName,
        source_relative_path: oa.sourceRelativePath ?? null,
        file_size_bytes: Number(or.byteSize ?? oa.byteSize ?? 0),
        sha256: or.blobHash,
        hash_algo: or.hashAlgo,
        canonical_hash: or.canonicalHash,
        semantic_hash: or.semanticHash,
        cas_object_id: or.casObjectId,
        mime_type: String(oa.mimeType || (oa.file instanceof File ? oa.file.type : "") || "application/octet-stream"),
        artifact_role: "other",
      });
    }

    const { error: unsetError } = await supabase
      .from("states")
      .update({ current: false })
      .eq("project_id", input.projectId)
      .eq("current", true);
    if (unsetError) throw new Error(unsetError.message);

    const insertPayloadBase = {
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
      ooo_version: input.oooVersion ?? null,
    };
    const insertPayloadWithBranch = {
      ...insertPayloadBase,
      branch_name: input.branchName ?? null,
    };
    let useBranchCol = true;
    let useOooCol = true;
    let insertStateError = (
      await supabase.from("states").insert(insertPayloadWithBranch)
    ).error;
    let insertErrorMessage = String(insertStateError?.message || "");

    if (missingSchemaColumn(insertErrorMessage, "ooo_version")) {
      useOooCol = false;
    }
    if (missingSchemaColumn(insertErrorMessage, "branch_name")) {
      useBranchCol = false;
    }
    if (!useOooCol || !useBranchCol) {
      const payload = {
        id: stateId,
        project_id: input.projectId,
        created_by: user.id,
        state_type: "commit" as const,
        commit_message: input.commitMessage.trim(),
        parent_state_id: validatedParentStateId,
        current: true,
        source: "web_manual" as const,
        lane_key: input.laneKey ?? null,
        lineage_type: lineageType,
        ...(useBranchCol ? { branch_name: input.branchName ?? null } : {}),
        ...(useOooCol ? { ooo_version: input.oooVersion ?? null } : {}),
      };
      ({ error: insertStateError } = await supabase.from("states").insert(payload));
      insertErrorMessage = String(insertStateError?.message || "");
      // Second pass if the first error mentioned only one missing col and the retry hit the other.
      if (missingSchemaColumn(insertErrorMessage, "ooo_version") && useOooCol) {
        useOooCol = false;
        const { ooo_version: _d, ...rest } = payload as typeof payload & { ooo_version?: unknown };
        ({ error: insertStateError } = await supabase.from("states").insert(rest));
        insertErrorMessage = String(insertStateError?.message || "");
      }
      if (missingSchemaColumn(insertErrorMessage, "branch_name") && useBranchCol) {
        useBranchCol = false;
        const retry = {
          id: stateId,
          project_id: input.projectId,
          created_by: user.id,
          state_type: "commit" as const,
          commit_message: input.commitMessage.trim(),
          parent_state_id: validatedParentStateId,
          current: true,
          source: "web_manual" as const,
          lane_key: input.laneKey ?? null,
          lineage_type: lineageType,
          ...(useOooCol ? { ooo_version: input.oooVersion ?? null } : {}),
        };
        ({ error: insertStateError } = await supabase.from("states").insert(retry));
      }
    }
    if (insertStateError) throw new Error(insertStateError.message);

    if (validatedParentStateId) {
      const { error: parentEdgeErr } = await supabase.from("state_parents").insert({
        id: crypto.randomUUID(),
        child_state_id: stateId,
        parent_state_id: validatedParentStateId,
        parent_role: "other",
      });
      if (parentEdgeErr) {
        const msg = String(parentEdgeErr.message || "");
        const missing = /state_parents|relation .* does not exist|schema cache|PGRST/i.test(msg);
        if (!missing) throw new Error(msg);
      }
    }

    const primaryFileId = crypto.randomUUID();
    const filesToInsert: Array<{
      id: string;
      state_id: string;
      storage_path: string;
      original_filename: string;
      source_relative_path?: string | null;
      file_size_bytes: number;
      sha256: string;
      hash_algo?: string | null;
      canonical_hash?: string | null;
      semantic_hash?: string | null;
      cas_object_id?: string | null;
      mime_type: string;
      artifact_role: StateArtifactRole;
    }> = [
      {
        id: primaryFileId,
        state_id: stateId,
        storage_path: primaryResolved.storagePath,
        original_filename: primaryFilename,
        source_relative_path: input.primaryFile.sourceRelativePath ?? null,
        file_size_bytes: Number(primaryResolved.byteSize || input.primaryFile.byteSize || 0),
        sha256: primaryResolved.blobHash,
        hash_algo: primaryResolved.hashAlgo,
        canonical_hash: primaryResolved.canonicalHash,
        semantic_hash: primaryResolved.semanticHash,
        cas_object_id: primaryResolved.casObjectId,
        mime_type: primaryMimeType,
        artifact_role: "primary",
      },
    ];

    if (preview && previewPath) {
      filesToInsert.push({
        id: crypto.randomUUID(),
        state_id: stateId,
        storage_path: previewResolved?.storagePath || previewPath,
        original_filename: preview.file.name,
        source_relative_path: preview.sourceRelativePath ?? null,
        file_size_bytes: preview.file.size,
        sha256: previewResolved?.blobHash || preview.sha256,
        hash_algo: previewResolved?.hashAlgo || "sha256",
        canonical_hash: previewResolved?.canonicalHash || null,
        semantic_hash: previewResolved?.semanticHash || null,
        cas_object_id: previewResolved?.casObjectId || null,
        mime_type: preview.file.type || "application/octet-stream",
        artifact_role: "preview",
      });
    }

    for (const row of otherFileRows) {
      filesToInsert.push(row);
    }

    let { error: insertFilesError } = await supabase
      .from("state_files")
      .insert(filesToInsert);
    const filesInsertErrorMessage = String(insertFilesError?.message || "");
    const missingSourceRelativePath =
      Boolean(filesInsertErrorMessage) &&
      /source_relative_path/i.test(filesInsertErrorMessage) &&
      /(column|schema cache|does not exist|relation|unexpected input)/i.test(filesInsertErrorMessage);
    if (missingSourceRelativePath) {
      const fallbackRows = filesToInsert.map(
        ({ source_relative_path: _drop, hash_algo: _h, canonical_hash: _c, semantic_hash: _s, cas_object_id: _co, ...rest }) =>
          rest
      );
      ({ error: insertFilesError } = await supabase.from("state_files").insert(fallbackRows));
    }
    if (insertFilesError) throw new Error(insertFilesError.message);

    if (!String(primaryResolved.storagePath || "").startsWith("cas://")) {
      await enqueuePreviewJobBestEffort(
        stateId,
        primaryFileId,
        primaryMimeType,
        primaryResolved.blobHash
      );
    }

    const provenancePayload = {
      id: crypto.randomUUID(),
      org_id: input.projectId,
      project_id: input.projectId,
      state_id: stateId,
      event_type: "commit",
      actor_user_id: user.id,
      actor_type: "human",
      parent_state_id: validatedParentStateId,
      child_state_id: stateId,
      source_artifact_sha256: validatedParentStateId ? null : primaryResolved.blobHash,
      target_artifact_sha256: primaryResolved.blobHash,
      lane_key: input.laneKey ?? null,
      ooo_version: input.oooVersion ?? null,
      tool_name: "esi-desktop-web-api",
      tool_version: "v1",
      client_surface: "web_manual",
      metadata: {
        commit_message: input.commitMessage.trim(),
        branch_name: input.branchName ?? null,
        lineage_type: lineageType,
        expected_parent_state_id: expectedParentStateId,
        resolved_parent_state_id: validatedParentStateId,
        ...(input.hostModelId ? { host_model_id: input.hostModelId } : {}),
        files: filesToInsert.map((f) => ({
          id: f.id,
          role: f.artifact_role,
          filename: f.original_filename,
          source_relative_path: f.source_relative_path ?? null,
          storage_path: f.storage_path,
          sha256: f.sha256,
          hash_algo: "sha256",
          canonical_hash: f.canonical_hash ?? null,
          semantic_hash: f.semantic_hash ?? null,
          cas_object_id: f.cas_object_id ?? null,
          byte_size: f.file_size_bytes,
        })),
      },
    };
    const { error: provErr } = await supabase.from("provenance_events").insert(provenancePayload);
    if (provErr) {
      const msg = String(provErr.message || "");
      const missingProvSchema = /provenance_events|relation .* does not exist|schema cache|PGRST/i.test(msg);
      if (!missingProvSchema) throw new Error(`Failed to write audit trail: ${msg}`);
    }
    const oooEventPayload: Record<string, unknown> = {
      id: crypto.randomUUID(),
      project_id: input.projectId,
      state_id: stateId,
      parent_event_id: null,
      event_kind: "decision",
      event_name: "commit_state",
      lane_key: input.laneKey ?? null,
      branch_name: input.branchName ?? null,
      source_tool: "esi-desktop-web-api",
      source_tool_version: "v1",
      adapter_version: null,
      actor_user_id: user.id,
      actor_type: "human",
      intent: input.commitMessage.trim(),
      payload: provenancePayload.metadata,
      happened_at: nowIso,
    };
    if (input.hostModelId) oooEventPayload.host_model_id = input.hostModelId;
    let { error: oooErr } = await supabase.from("ooo_events").insert(oooEventPayload);
    if (oooErr && /host_model_id|schema cache|column/i.test(String(oooErr.message || ""))) {
      const { host_model_id: _drop, ...legacy } = oooEventPayload;
      ({ error: oooErr } = await supabase.from("ooo_events").insert(legacy));
    }
    if (oooErr) {
      const msg = String(oooErr.message || "");
      const missing = /ooo_events|relation .* does not exist|schema cache|PGRST/i.test(msg);
      if (!missing) throw new Error(`Failed to write OOO event: ${msg}`);
    }

    const addedBytes = filesToInsert.reduce((sum, f) => sum + f.file_size_bytes, 0);
    const { recordSeatMemory } = await import("@/lib/db/seat-memory");
    const memory = await recordSeatMemory({
      userId: user.id,
      surface: "vault",
      action: "push",
      projectId: input.projectId,
      byteSize: addedBytes,
    });
    if (!memory.ok) throw new Error(memory.message);
    const storageBytes = Number(project.storage_bytes ?? 0) + addedBytes;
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
      await objectStore(STORAGE_BUCKET).remove(uploadedPaths);
    }
    if (createdCasObjectIds.length > 0) {
      await supabase.from("cas_objects").delete().in("id", createdCasObjectIds);
    }
    await supabase.from("state_files").delete().eq("state_id", stateId);
    await supabase.from("states").delete().eq("id", stateId);
    throw e;
  }
}

export type ListStudioChronicleOptions = {
  /** Only this vault gets tip-first timeline + CAD enrich; others stay lean. */
  focusProjectId?: string | null;
};

/** Parallel head counts for ooo_events so studio tabs stay accurate without N sequential summaries. */
async function countOooEventsByProjectIds(
  projectIds: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (projectIds.length === 0) return counts;

  const adminClient = createSupabaseServiceRoleClient();
  if (!adminClient) {
    for (const id of projectIds) counts.set(id, 0);
    return counts;
  }
  const admin = adminClient;

  const CONCURRENCY = 8;
  let cursor = 0;
  async function worker() {
    while (cursor < projectIds.length) {
      const i = cursor++;
      const id = projectIds[i]!;
      try {
        const { count } = await admin
          .from("ooo_events")
          .select("id", { count: "exact", head: true })
          .eq("project_id", id);
        counts.set(id, count ?? 0);
      } catch {
        counts.set(id, 0);
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, projectIds.length) }, () => worker()),
  );
  return counts;
}

/**
 * Lean studio cockpit load: owner vault list + event counts for all,
 * full tip-first timeline only for the focus vault. Skips bulk state signing
 * (frames are primary; states always []).
 */
export async function listStudioChronicleForUser(
  user: User,
  options?: ListStudioChronicleOptions,
): Promise<StudioVaultChronicle[]> {
  const supabase = await createSupabaseServerClient();

  const { data: projectRows, error: projectError } = await supabase
    .from("projects")
    .select("id, title, slug, state_count, last_state_at, visibility, fork_parent_id")
    .eq("owner_id", user.id)
    .order("updated_at", { ascending: false });

  if (projectError) {
    throw new Error(`Failed to list vaults: ${projectError.message}`);
  }

  const projects = (projectRows ?? []) as Record<string, unknown>[];
  // Session RLS can miss a vault Rhino just linked (service-role insert, same owner).
  // Only rows with this owner_id are added — other accounts stay hidden.
  const adminList = createSupabaseServiceRoleClient();
  if (adminList) {
    const seen = new Set(projects.map((row) => String(row.id)));
    const { data: ownedRows, error: ownedErr } = await adminList
      .from("projects")
      .select("id, title, slug, state_count, last_state_at, visibility, fork_parent_id")
      .eq("owner_id", user.id)
      .order("updated_at", { ascending: false });
    if (!ownedErr) {
      for (const row of ownedRows ?? []) {
        const id = String((row as { id?: string }).id ?? "");
        if (!id || seen.has(id)) continue;
        seen.add(id);
        projects.push(row as Record<string, unknown>);
      }
    }
  }
  if (projects.length === 0) return [];

  const projectIds = projects.map((row) => String(row.id));
  const eventCounts = await countOooEventsByProjectIds(projectIds);

  const projectMetas = projects.map((row) => {
    const id = String(row.id);
    const stateCount = Number(row.state_count ?? 0);
    return {
      id,
      title: String(row.title),
      slug: String(row.slug ?? ""),
      state_count: stateCount,
      event_count: eventCounts.get(id) ?? 0,
      last_state_at: row.last_state_at != null ? String(row.last_state_at) : null,
      visibility: row.visibility as ProjectWithMeta["visibility"],
      fork_parent_id: row.fork_parent_id != null ? String(row.fork_parent_id) : null,
    };
  });

  const focusId = resolveStudioChronicleFocusProjectId(
    projectMetas,
    options?.focusProjectId,
  );

  let focusFrames: PublicChronicleFrame[] = [];
  let focusBranches = ["main"];
  if (focusId) {
    try {
      [focusFrames, focusBranches] = await Promise.all([
        listUnifiedChronicleTimeline(focusId, 64, "main"),
        listOooChronicleBranches(focusId),
      ]);
      // Same CAD enrich as /api/projects/[id]/chronicle so Studio Download/Open unlocks after tip-cad.
      focusFrames = await enrichFramesWithCadDownload(focusId, focusFrames);
    } catch {
      focusFrames = [];
      focusBranches = ["main"];
    }
  }

  const vaults: StudioVaultChronicle[] = [];

  for (const meta of projectMetas) {
    const isFocus = meta.id === focusId;
    const frames = isFocus ? focusFrames : [];
    const branches = isFocus ? focusBranches : ["main"];

    // Always include owned vaults — newly Linked Rhino vaults must show on Time Machine
    // even before the first Seal/moment lands in ooo_events (genesis alone can lag).
    vaults.push({
      project: meta,
      frames,
      branches,
      states: [],
    });
  }

  vaults.sort((a, b) => {
    const aTime =
      a.frames[a.frames.length - 1]?.createdAt ?? a.project.last_state_at ?? "";
    const bTime =
      b.frames[b.frames.length - 1]?.createdAt ?? b.project.last_state_at ?? "";
    if (aTime && bTime && aTime !== bTime) return bTime.localeCompare(aTime);
    return (b.project.event_count || 0) - (a.project.event_count || 0);
  });

  return vaults;
}

