import {
  resolveLatestStoredViewportPreviewUrl,
  viewportClientEventIdMatchesStorage,
  viewportPreviewApiUrl,
  listStoredViewportClientEventIds,
} from "@/lib/db/ooo-viewport-capture";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { getProjectTipCadPointer } from "@/lib/ooo/tip-cad-pointer";
import {
  isChronicleInlinePreviewMime,
  stateInlinePreviewUrl,
} from "@/lib/utils/state-display";

export type ChronicleTipPreview = {
  previewUrl: string;
  previewKind: "image" | "video";
};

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
    const admin = createSupabaseServiceRoleClient();
    if (admin) {
      const { data } = await admin
        .from("state_files")
        .select("mime_type, artifact_role, storage_path")
        .eq("state_id", tip.stateId)
        .in("artifact_role", ["preview", "primary"]);
      const files = (data ?? []) as Array<{
        mime_type?: string | null;
        artifact_role?: string | null;
        storage_path?: string | null;
      }>;
      const previewFile =
        files.find((f) => f.artifact_role === "preview" && String(f.storage_path || "").trim()) ??
        files.find(
          (f) =>
            f.artifact_role === "primary" &&
            isChronicleInlinePreviewMime(String(f.mime_type || "")) &&
            String(f.storage_path || "").trim(),
        );
      if (previewFile) {
        const mime = String(previewFile.mime_type || "");
        const previewKind: ChronicleTipPreview["previewKind"] = mime.startsWith("video/")
          ? "video"
          : "image";
        return { previewUrl: stateInlinePreviewUrl(tip.stateId), previewKind };
      }
    }
  }

  return null;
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
