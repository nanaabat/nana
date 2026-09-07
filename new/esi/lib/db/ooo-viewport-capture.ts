import { createHash } from "node:crypto";
import { ingestOooHistoryRows } from "@/lib/db/ooo-chronicle";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { createSignedUrlForStoragePath } from "@/lib/db/states";

const STORAGE_BUCKET = "state-files";

export function viewportPreviewApiUrl(projectId: string, clientEventId: string): string {
  return `/api/projects/${encodeURIComponent(projectId)}/ooo/viewport/preview?client_event_id=${encodeURIComponent(clientEventId)}`;
}

export function viewportStudioPreviewApiUrl(projectId: string, clientEventId: string): string {
  return `${viewportPreviewApiUrl(projectId, clientEventId)}&role=studio`;
}

/** Storage filenames strip unsafe chars; match both raw and sanitized client_event_id. */
export function sanitizeViewportClientEventId(clientEventId: string): string {
  return clientEventId.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 120);
}

export function viewportClientEventIdMatchesStorage(
  storedIds: Set<string>,
  clientEventId: string,
): boolean {
  const raw = String(clientEventId || "").trim();
  if (!raw) return false;
  if (storedIds.has(raw)) return true;
  const safe = sanitizeViewportClientEventId(raw);
  return safe.length > 0 && storedIds.has(safe);
}

export function oooViewportStoragePath(
  projectId: string,
  clientEventId: string,
): string {
  const safe = sanitizeViewportClientEventId(clientEventId);
  return `${projectId}/ooo-viewports/${safe}.png`;
}

export function oooStudioViewportStoragePath(
  projectId: string,
  clientEventId: string,
): string {
  const safe = sanitizeViewportClientEventId(clientEventId);
  return `${projectId}/ooo-viewports/${safe}.studio.png`;
}

/** Attach a Rhino viewport PNG to an OOO History row (creates event stub if ingest is still in flight). */
export async function attachOooViewportCapture(input: {
  projectId: string;
  userId: string;
  clientEventId: string;
  pngBytes: Uint8Array;
  label?: string | null;
  role?: "witness" | "studio" | null;
}): Promise<{ storagePath: string; previewUrl: string | null }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  const studio = input.role === "studio";
  const storagePath = studio
    ? oooStudioViewportStoragePath(input.projectId, input.clientEventId)
    : oooViewportStoragePath(input.projectId, input.clientEventId);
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

  const prior = (existing?.payload as Record<string, unknown> | null) ?? {};
  const mergedPayload = studio
    ? {
        ...prior,
        studio_viewport_storage_path: storagePath,
        studio_viewport_sha256: sha,
        actor_label:
          typeof prior.actor_label === "string" ? String(prior.actor_label) : "Owner",
      }
    : {
        ...prior,
        viewport_storage_path: storagePath,
        viewport_sha256: sha,
        preview_kind: "image",
        actor_label:
          typeof prior.actor_label === "string" ? String(prior.actor_label) : "Owner",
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

  const previewUrl = studio
    ? viewportStudioPreviewApiUrl(input.projectId, input.clientEventId)
    : viewportPreviewApiUrl(input.projectId, input.clientEventId);

  if (studio && previewUrl) {
    try {
      const { setProjectViewcard } = await import("@/lib/chronicle/vault-viewcard");
      // Never clobber an owner-set manual still/video face.
      await setProjectViewcard({
        projectId: input.projectId,
        coverPreviewUrl: previewUrl,
        coverRecordId: input.clientEventId,
        coverMediaKind: "image",
        skipIfManual: true,
      });
    } catch {
      /* non-fatal for capture path */
    }
  }

  return { storagePath, previewUrl };
}

/** Ordered storage paths to try when loading a forked or legacy viewport PNG. */
export function viewportStoragePathCandidates(input: {
  projectId: string;
  clientEventId: string;
  payloadStoragePath?: string | null;
  forkParentProjectId?: string | null;
  role?: "witness" | "studio" | null;
}): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (path: string | null | undefined) => {
    const trimmed = String(path || "").trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    out.push(trimmed);
  };
  const studio = input.role === "studio";
  add(
    studio
      ? oooStudioViewportStoragePath(input.projectId, input.clientEventId)
      : oooViewportStoragePath(input.projectId, input.clientEventId),
  );
  add(input.payloadStoragePath);
  if (input.forkParentProjectId) {
    add(
      studio
        ? oooStudioViewportStoragePath(input.forkParentProjectId, input.clientEventId)
        : oooViewportStoragePath(input.forkParentProjectId, input.clientEventId),
    );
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
  role?: "witness" | "studio" | null;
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

export async function storageObjectExists(storagePath: string): Promise<boolean> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return false;
  const path = String(storagePath || "").trim();
  if (!path) return false;

  const { error: downloadErr } = await admin.storage.from(STORAGE_BUCKET).download(path);
  if (!downloadErr) return true;

  const slash = path.lastIndexOf("/");
  const folder = slash >= 0 ? path.slice(0, slash) : "";
  const name = slash >= 0 ? path.slice(slash + 1) : path;
  const { data, error } = await admin.storage.from(STORAGE_BUCKET).list(folder, { limit: 1000 });
  if (error) return false;
  return (data ?? []).some((o) => o.name === name);
}

/** Return viewport preview API URL only when a PNG exists in storage. */
export async function resolveViewportPreviewUrl(input: {
  projectId: string;
  clientEventId: string;
  payload: Record<string, unknown>;
  forkParentProjectId?: string | null;
}): Promise<string | null> {
  const eventId = String(input.clientEventId || "").trim();
  if (!eventId || !input.projectId) return null;

  const payloadPath =
    typeof input.payload.viewport_storage_path === "string"
      ? input.payload.viewport_storage_path.trim()
      : "";

  const png = await loadOooViewportPng({
    projectId: input.projectId,
    clientEventId: eventId,
    payloadStoragePath: payloadPath || null,
    forkParentProjectId: input.forkParentProjectId ?? null,
  });
  if (!png) return null;
  return viewportPreviewApiUrl(input.projectId, eventId);
}

export async function previewUrlForViewportPayload(
  payload: Record<string, unknown>,
  projectId: string,
  clientEventId?: string | null,
  forkParentProjectId?: string | null,
): Promise<string | null> {
  const eventId = clientEventId?.trim();
  if (eventId && projectId) {
    const studioPath =
      typeof payload.studio_viewport_storage_path === "string"
        ? payload.studio_viewport_storage_path.trim()
        : "";
    if (studioPath) {
      const studioPng = await loadOooViewportPng({
        projectId,
        clientEventId: eventId,
        payloadStoragePath: studioPath,
        forkParentProjectId,
        role: "studio",
      });
      if (studioPng) return viewportStudioPreviewApiUrl(projectId, eventId);
    }

    const fromStorage = await resolveViewportPreviewUrl({
      projectId,
      clientEventId: eventId,
      payload,
      forkParentProjectId,
    });
    if (fromStorage) return fromStorage;
  }

  // Prefer same-origin preview API URLs (signed storage URLs expire and break feed imgs).
  const studioFallback = payload.studio_viewport_storage_path;
  if (typeof studioFallback === "string" && studioFallback.trim()) {
    if (await storageObjectExists(studioFallback.trim())) {
      if (eventId && projectId) return viewportStudioPreviewApiUrl(projectId, eventId);
      return createSignedUrlForStoragePath(studioFallback.trim());
    }
  }

  const path = payload.viewport_storage_path;
  if (typeof path === "string" && path.trim()) {
    if (await storageObjectExists(path.trim())) {
      if (eventId && projectId) return viewportPreviewApiUrl(projectId, eventId);
      return createSignedUrlForStoragePath(path.trim());
    }
  }
  return null;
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
    const { data, error } = await admin.storage.from(STORAGE_BUCKET).list(`${prefix}/ooo-viewports`, {
      limit: 1000,
      sortBy: { column: "updated_at", order: "desc" },
    });
    if (error) continue;
    for (const file of data ?? []) {
      const name = String(file.name || "");
      if (!name.endsWith(".png")) continue;
      if (name.endsWith(".studio.png")) continue;
      const eventId = name.slice(0, -4);
      if (eventId) ids.add(eventId);
    }
  }

  return ids;
}

/** Seal chapter-card ids (`{recordId}.studio.png`). Independent of witness stills. */
export async function listStoredStudioViewportClientEventIds(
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
    const { data, error } = await admin.storage.from(STORAGE_BUCKET).list(`${prefix}/ooo-viewports`, {
      limit: 1000,
      sortBy: { column: "updated_at", order: "desc" },
    });
    if (error) continue;
    for (const file of data ?? []) {
      const name = String(file.name || "");
      if (!name.endsWith(".studio.png")) continue;
      const eventId = name.slice(0, -".studio.png".length);
      if (eventId) ids.add(eventId);
    }
  }

  return ids;
}

/** Newest stored viewport still for tip / CMD fallback (same-origin preview API). */
export async function resolveLatestStoredViewportPreviewUrl(
  projectId: string,
  forkParentProjectId?: string | null,
): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const prefixes = [projectId];
  const parent = forkParentProjectId?.trim();
  if (parent && parent !== projectId) prefixes.push(parent);

  let latest: { eventId: string; updatedAt: number } | null = null;

  for (const prefix of prefixes) {
    const { data, error } = await admin.storage.from(STORAGE_BUCKET).list(`${prefix}/ooo-viewports`, {
      limit: 1000,
      sortBy: { column: "updated_at", order: "desc" },
    });
    if (error) continue;
    for (const file of data ?? []) {
      const name = String(file.name || "");
      if (!name.endsWith(".png") || name.endsWith(".studio.png")) continue;
      const eventId = name.slice(0, -4);
      if (!eventId) continue;
      const updatedAt = file.updated_at ? Date.parse(String(file.updated_at)) : 0;
      if (!latest || updatedAt > latest.updatedAt) {
        latest = { eventId, updatedAt };
      }
    }
  }

  if (!latest) return null;
  return viewportPreviewApiUrl(projectId, latest.eventId);
}

/** Newest Seal studio still for vault viewcards (Universe / profile pins). */
export async function resolveLatestStoredStudioViewportPreviewUrl(
  projectId: string,
  forkParentProjectId?: string | null,
): Promise<string | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const prefixes = [projectId];
  const parent = forkParentProjectId?.trim();
  if (parent && parent !== projectId) prefixes.push(parent);

  let latest: { eventId: string; updatedAt: number } | null = null;

  for (const prefix of prefixes) {
    const { data, error } = await admin.storage.from(STORAGE_BUCKET).list(`${prefix}/ooo-viewports`, {
      limit: 1000,
      sortBy: { column: "updated_at", order: "desc" },
    });
    if (error) continue;
    for (const file of data ?? []) {
      const name = String(file.name || "");
      if (!name.endsWith(".studio.png")) continue;
      const eventId = name.slice(0, -".studio.png".length);
      if (!eventId) continue;
      const updatedAt = file.updated_at ? Date.parse(String(file.updated_at)) : 0;
      if (!latest || updatedAt > latest.updatedAt) {
        latest = { eventId, updatedAt };
      }
    }
  }

  if (!latest) {
    return resolveLatestStoredViewportPreviewUrl(projectId, forkParentProjectId);
  }
  return viewportStudioPreviewApiUrl(projectId, latest.eventId);
}

