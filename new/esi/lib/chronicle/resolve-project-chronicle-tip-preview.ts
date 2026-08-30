import {
  resolveLatestStoredViewportPreviewUrl,
  viewportClientEventIdMatchesStorage,
  viewportPreviewApiUrl,
  listStoredViewportClientEventIds,
} from "@/lib/db/ooo-viewport-capture";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { createSignedUrlForStoragePath, getStateByIdWithResolvedFiles } from "@/lib/db/states";
import { getProjectTipCadPointer } from "@/lib/ooo/tip-cad-pointer";
import {
  inferChroniclePreviewMime,
  pickChroniclePreviewFile,
  stateInlinePreviewUrl,
} from "@/lib/utils/state-display";

export type ChronicleTipPreview = {
  previewUrl: string;
  previewKind: "image" | "video";
};

async function previewFromResolvedState(stateId: string): Promise<ChronicleTipPreview | null> {
  const state = await getStateByIdWithResolvedFiles(stateId);
  if (!state) return null;
  const file = pickChroniclePreviewFile(state.files);
  if (!file) return null;
  const mime = inferChroniclePreviewMime(file);
  const previewKind = mime.startsWith("video/") ? "video" : "image";
  const storagePath = String(file.resolved_storage_path || file.storage_path || "").trim();
  if (storagePath && !storagePath.startsWith("cas://")) {
    const signed = await createSignedUrlForStoragePath(storagePath);
    if (signed) return { previewUrl: signed, previewKind };
  }
  return { previewUrl: stateInlinePreviewUrl(state.id), previewKind };
}

/** Newest commit in the vault that has a browser preview artifact (preview role or image primary). */
async function resolveLatestProjectStatePreview(projectId: string): Promise<ChronicleTipPreview | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const { data: states, error } = await admin
    .from("states")
    .select("id")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(24);

  if (error || !states?.length) return null;

  for (const row of states) {
    const stateId = String((row as { id: string }).id || "").trim();
    if (!stateId) continue;
    const preview = await previewFromResolvedState(stateId);
    if (preview) return preview;
  }

  return null;
}

/**
 * Best available vault-wide still when per-CMD rows lack their own PNG.
 * Rhino captures viewport stills on Seal / connect, not every command.
 */
export async function resolveProjectChronicleTipPreview(
  projectId: string,
  forkParentProjectId?: string | null,
): Promise<ChronicleTipPreview | null> {
  const storedIds = await listStoredViewportClientEventIds(projectId, forkParentProjectId);
  if (storedIds.size > 0) {
    const fromTimeline = await resolveLatestViewportFromChronicleEvents(
      projectId,
      storedIds,
      forkParentProjectId,
    );
    if (fromTimeline) return fromTimeline;

    const latestUrl = await resolveLatestStoredViewportPreviewUrl(projectId, forkParentProjectId);
    if (latestUrl) return { previewUrl: latestUrl, previewKind: "image" };
  }

  const tip = await getProjectTipCadPointer(projectId);
  if (tip?.stateId) {
    const fromTip = await previewFromResolvedState(tip.stateId);
    if (fromTip) return fromTip;
  }

  return resolveLatestProjectStatePreview(projectId);
}

async function resolveLatestViewportFromChronicleEvents(
  projectId: string,
  storedIds: Set<string>,
  forkParentProjectId?: string | null,
): Promise<ChronicleTipPreview | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const projectIds = [projectId];
  const parent = forkParentProjectId?.trim();
  if (parent && parent !== projectId) projectIds.push(parent);

  const { data, error } = await admin
    .from("ooo_events")
    .select("client_event_id, happened_at")
    .in("project_id", projectIds)
    .order("happened_at", { ascending: false })
    .limit(256);

  if (error || !data?.length) return null;

  for (const row of data) {
    const clientEventId = row.client_event_id != null ? String(row.client_event_id) : "";
    if (!clientEventId || !viewportClientEventIdMatchesStorage(storedIds, clientEventId)) continue;
    return {
      previewUrl: viewportPreviewApiUrl(projectId, clientEventId),
      previewKind: "image",
    };
  }

  return null;
}
