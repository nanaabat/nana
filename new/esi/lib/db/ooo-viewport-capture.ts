import { createHash } from "node:crypto";
import { ingestOooHistoryRows } from "@/lib/db/ooo-chronicle";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { createSignedUrlForStoragePath } from "@/lib/db/states";

const STORAGE_BUCKET = "state-files";

export function viewportPreviewApiUrl(projectId: string, clientEventId: string): string {
  return `/api/projects/${encodeURIComponent(projectId)}/ooo/viewport/preview?client_event_id=${encodeURIComponent(clientEventId)}`;
}

export function oooViewportStoragePath(
  projectId: string,
  clientEventId: string,
): string {
  const safe = clientEventId.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 120);
  return `${projectId}/ooo-viewports/${safe}.png`;
}

/** Attach a Rhino viewport PNG to an OOO History row (creates event stub if ingest is still in flight). */
export async function attachOooViewportCapture(input: {
  projectId: string;
  userId: string;
  clientEventId: string;
  pngBytes: Uint8Array;
  label?: string | null;
}): Promise<{ storagePath: string; previewUrl: string | null }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const storagePath = oooViewportStoragePath(input.projectId, input.clientEventId);
  const sha = createHash("sha256").update(input.pngBytes).digest("hex");

  const { error: uploadErr } = await admin.storage.from(STORAGE_BUCKET).upload(storagePath, input.pngBytes, {
    contentType: "image/png",
    upsert: true,
  });
  if (uploadErr) throw new Error(`Viewport upload failed: ${uploadErr.message}`);

  const { data: existing } = await admin
    .from("ooo_events")
    .select("id, payload")
    .eq("project_id", input.projectId)
    .eq("client_event_id", input.clientEventId)
    .maybeSingle();

  const mergedPayload = {
    ...((existing?.payload as Record<string, unknown> | null) ?? {}),
    viewport_storage_path: storagePath,
    viewport_sha256: sha,
    preview_kind: "image",
    actor_label:
      typeof (existing?.payload as Record<string, unknown> | undefined)?.actor_label === "string"
        ? String((existing?.payload as Record<string, unknown>).actor_label)
        : "Owner",
  };

  if (existing?.id) {
    const { error } = await admin
      .from("ooo_events")
      .update({ payload: mergedPayload })
      .eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    await ingestOooHistoryRows({
      projectId: input.projectId,
      userId: input.userId,
      rows: [
        {
          client_event_id: input.clientEventId,
          event_kind: "action",
          event_name: "rhino_viewport",
          change_unit_label: input.label?.trim().slice(0, 500) || "Rhino viewport",
          source_tool: "rhino",
          actor_type: "human",
          payload: mergedPayload,
        },
      ],
    });
  }

  const previewUrl = viewportPreviewApiUrl(input.projectId, input.clientEventId);
  return { storagePath, previewUrl };
}

/** Ordered storage paths to try when loading a forked or legacy viewport PNG. */
export function viewportStoragePathCandidates(input: {
  projectId: string;
  clientEventId: string;
  payloadStoragePath?: string | null;
  forkParentProjectId?: string | null;
}): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (path: string | null | undefined) => {
    const trimmed = String(path || "").trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    out.push(trimmed);
  };
  add(oooViewportStoragePath(input.projectId, input.clientEventId));
  add(input.payloadStoragePath);
  if (input.forkParentProjectId) {
    add(oooViewportStoragePath(input.forkParentProjectId, input.clientEventId));
  }
  return out;
}

/** Load a stored viewport PNG for same-origin preview (time machine spindle). */
export async function loadOooViewportPng(input: {
  projectId: string;
  clientEventId: string;
  /** Event payload path (often still on parent project after fork). */
  payloadStoragePath?: string | null;
  /** Parent project when child is a fork (canonical child PNG may be absent). */
  forkParentProjectId?: string | null;
}): Promise<{ bytes: Uint8Array; storagePath: string } | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const candidates = viewportStoragePathCandidates(input);
  for (const storagePath of candidates) {
    const { data, error } = await admin.storage.from(STORAGE_BUCKET).download(storagePath);
    if (error || !data) continue;
    const bytes = new Uint8Array(await data.arrayBuffer());
    if (bytes.length === 0) continue;
    return { bytes, storagePath };
  }
  return null;
}

export async function previewUrlForViewportPayload(
  payload: Record<string, unknown>,
  projectId: string,
  clientEventId?: string | null,
): Promise<string | null> {
  const path = payload.viewport_storage_path;
  if (typeof path !== "string" || !path.trim()) return null;
  const eventId = clientEventId?.trim();
  if (eventId && projectId) return viewportPreviewApiUrl(projectId, eventId);
  return createSignedUrlForStoragePath(path.trim());
}

/** Client event ids with a stored viewport PNG (child + optional fork parent). */
export async function listStoredViewportClientEventIds(
  projectId: string,
  forkParentProjectId?: string | null,
): Promise<Set<string>> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return new Set();

  const ids = new Set<string>();
  const prefixes = [projectId];
  const parent = forkParentProjectId?.trim();
  if (parent && parent !== projectId) prefixes.push(parent);

  for (const prefix of prefixes) {
    const { data } = await admin.storage.from(STORAGE_BUCKET).list(`${prefix}/ooo-viewports`, {
      limit: 1000,
    });
    for (const file of data ?? []) {
      const name = String(file.name || "");
      if (!name.endsWith(".png")) continue;
      const eventId = name.slice(0, -4);
      if (eventId) ids.add(eventId);
    }
  }

  return ids;
}
