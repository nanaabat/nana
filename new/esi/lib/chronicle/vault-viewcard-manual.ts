/**
 * Manual vault viewcard still (owner-set face for Pinterest-style cards).
 * Storage path is stable; public URL is same-origin preview route.
 */

import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import { setProjectViewcard } from "@/lib/chronicle/vault-viewcard";

const STORAGE_BUCKET = "state-files";
const MAX_BYTES = 4 * 1024 * 1024;

export function vaultViewcardStoragePath(projectId: string, ext: string): string {
  const safe = String(ext || "jpg").replace(/[^a-z0-9]+/gi, "").toLowerCase() || "jpg";
  return `${projectId}/vault-viewcard/face.${safe}`;
}

export function vaultViewcardPreviewApiUrl(projectId: string): string {
  return `/api/projects/${encodeURIComponent(projectId)}/viewcard/preview`;
}

export function extensionForMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes("png")) return "png";
  if (m.includes("webp")) return "webp";
  if (m.includes("gif")) return "gif";
  return "jpg";
}

/** Upload a still and pin it as the vault viewcard. */
export async function uploadManualVaultViewcard(input: {
  projectId: string;
  bytes: Uint8Array;
  contentType: string;
}): Promise<{ previewUrl: string; storagePath: string }> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY required");

  if (input.bytes.byteLength <= 0) throw new Error("Empty image");
  if (input.bytes.byteLength > MAX_BYTES) throw new Error("Image too large (max 4MB)");

  const mime = String(input.contentType || "image/jpeg").split(";")[0].trim() || "image/jpeg";
  if (!mime.startsWith("image/")) throw new Error("Image required");

  const ext = extensionForMime(mime);
  const storagePath = vaultViewcardStoragePath(input.projectId, ext);

  // Clear sibling face.* so preview always finds one object.
  const folder = `${input.projectId}/vault-viewcard`;
  const listed = await admin.storage.from(STORAGE_BUCKET).list(folder, { limit: 20 });
  for (const file of listed.data ?? []) {
    const name = String(file.name || "");
    if (!name.startsWith("face.")) continue;
    await admin.storage.from(STORAGE_BUCKET).remove([`${folder}/${name}`]);
  }

  const { error: uploadErr } = await admin.storage.from(STORAGE_BUCKET).upload(storagePath, input.bytes, {
    contentType: mime,
    upsert: true,
  });
  if (uploadErr) throw new Error(uploadErr.message);

  const previewUrl = vaultViewcardPreviewApiUrl(input.projectId);
  await setProjectViewcard({
    projectId: input.projectId,
    coverPreviewUrl: previewUrl,
    coverRecordId: "manual",
  });

  return { previewUrl, storagePath };
}

/** Load the manual face bytes from storage (any face.* extension). */
export async function loadManualVaultViewcardPng(
  projectId: string,
): Promise<{ bytes: Uint8Array; contentType: string } | null> {
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;

  const folder = `${projectId}/vault-viewcard`;
  const listed = await admin.storage.from(STORAGE_BUCKET).list(folder, {
    limit: 20,
    sortBy: { column: "updated_at", order: "desc" },
  });
  if (listed.error || !listed.data?.length) return null;

  const face = listed.data.find((f) => String(f.name || "").startsWith("face."));
  if (!face) return null;

  const path = `${folder}/${face.name}`;
  const { data, error } = await admin.storage.from(STORAGE_BUCKET).download(path);
  if (error || !data) return null;

  const buf = new Uint8Array(await data.arrayBuffer());
  const name = String(face.name).toLowerCase();
  const contentType = name.endsWith(".png")
    ? "image/png"
    : name.endsWith(".webp")
      ? "image/webp"
      : name.endsWith(".gif")
        ? "image/gif"
        : "image/jpeg";
  return { bytes: buf, contentType };
}
