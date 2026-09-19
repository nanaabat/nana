/**
 * Manual vault viewcard face (still or short video) for Pinterest-style cards.
 * Primary store: AWS S3 (same II.I media bucket). Preview is same-origin.
 */

import {
  deleteIi1S3MediaObjects,
  getIi1S3MediaObject,
  ii1MediaS3Configured,
  listIi1S3MediaKeys,
  putIi1S3MediaObject,
  signedIi1S3MediaPutUrl,
} from "@/lib/media/ii1-s3-media";
import { setProjectViewcard } from "@/lib/chronicle/vault-viewcard";
import {
  VAULT_FACE_DIRECT_MAX_BYTES,
  extensionForMime,
  softVaultFaceStorageError,
  validateVaultFaceFile,
  type VaultFaceKind,
} from "@/lib/projects/vault-face-media";

export {
  VAULT_FACE_DIRECT_MAX_BYTES,
  VAULT_FACE_IMAGE_MAX_BYTES,
  VAULT_FACE_VIDEO_MAX_BYTES,
  extensionForMime,
  sniffVaultFaceMime,
  softVaultFaceStorageError,
  validateVaultFaceFile,
  type VaultFaceKind,
} from "@/lib/projects/vault-face-media";

export function vaultViewcardStoragePath(projectId: string, ext: string): string {
  const safe = String(ext || "jpg").replace(/[^a-z0-9]+/gi, "").toLowerCase() || "jpg";
  return `vault-viewcard/${projectId}/face.${safe}`;
}

export function vaultViewcardPrefix(projectId: string): string {
  return `vault-viewcard/${projectId}/`;
}

export function vaultViewcardPreviewApiUrl(projectId: string): string {
  return `/api/projects/${encodeURIComponent(projectId)}/viewcard/preview`;
}

function mimeFromFaceKey(key: string): string {
  const name = key.toLowerCase();
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  if (name.endsWith(".webm")) return "video/webm";
  if (name.endsWith(".mov")) return "video/quicktime";
  if (name.endsWith(".mp4") || name.endsWith(".m4v")) return "video/mp4";
  return "image/jpeg";
}

function kindFromMime(mime: string): VaultFaceKind {
  return mime.startsWith("video/") ? "video" : "image";
}

/** Prefer a video face.* key when both still and clip exist. */
export function pickManualVaultViewcardFaceKey(prefix: string, keys: string[]): string | null {
  const faceKeys = keys.filter((k) => k.slice(prefix.length).startsWith("face."));
  const ordered = [
    ...faceKeys.filter((k) => /\.(mp4|webm|mov|m4v)$/i.test(k)),
    ...faceKeys.filter((k) => !/\.(mp4|webm|mov|m4v)$/i.test(k)),
  ];
  return ordered[0] || null;
}

async function clearSiblingFaces(projectId: string, keepKey?: string): Promise<void> {
  const prefix = vaultViewcardPrefix(projectId);
  const keys = await listIi1S3MediaKeys(prefix);
  const doomed = keys.filter((k) => {
    const base = k.slice(prefix.length);
    if (!base.startsWith("face.")) return false;
    return !keepKey || k !== keepKey;
  });
  if (doomed.length) await deleteIi1S3MediaObjects(doomed);
}

/** Pin DB + return preview URL after bytes are already on S3 at the stable key. */
export async function pinManualVaultViewcard(input: {
  projectId: string;
  objectKey: string;
  mime: string;
  kind: VaultFaceKind;
}): Promise<{ previewUrl: string; storagePath: string; kind: VaultFaceKind; mime: string }> {
  await clearSiblingFaces(input.projectId, input.objectKey);
  const previewUrl = vaultViewcardPreviewApiUrl(input.projectId);
  await setProjectViewcard({
    projectId: input.projectId,
    coverPreviewUrl: previewUrl,
    coverRecordId: "manual",
    coverMediaKind: input.kind,
    coverMime: input.mime,
  });
  return {
    previewUrl,
    storagePath: input.objectKey,
    kind: input.kind,
    mime: input.mime,
  };
}

/** Server-side PUT for small faces (images / tiny clips under direct max). */
export async function uploadManualVaultViewcard(input: {
  projectId: string;
  bytes: Uint8Array;
  contentType: string;
  filename?: string;
}): Promise<{ previewUrl: string; storagePath: string; kind: VaultFaceKind; mime: string }> {
  if (!ii1MediaS3Configured()) {
    throw new Error("Vault face storage is not configured");
  }

  const validation = validateVaultFaceFile({
    contentType: input.contentType,
    byteSize: input.bytes.byteLength,
    filename: input.filename,
  });
  if (!validation.ok) throw new Error(validation.message);

  if (input.bytes.byteLength > VAULT_FACE_DIRECT_MAX_BYTES) {
    throw new Error("File too large for direct upload; use signed upload");
  }

  const ext = extensionForMime(validation.mime);
  const objectKey = vaultViewcardStoragePath(input.projectId, ext);

  try {
    await putIi1S3MediaObject({
      objectKey,
      body: Buffer.from(input.bytes),
      contentType: validation.mime,
    });
  } catch (e) {
    throw new Error(softVaultFaceStorageError(e));
  }

  return pinManualVaultViewcard({
    projectId: input.projectId,
    objectKey,
    mime: validation.mime,
    kind: validation.kind,
  });
}

/** Presign a client PUT to the stable vault-face key. */
export async function presignManualVaultViewcard(input: {
  projectId: string;
  contentType: string;
  byteSize: number;
  filename?: string;
}): Promise<{
  signedUrl: string;
  objectKey: string;
  mime: string;
  kind: VaultFaceKind;
}> {
  if (!ii1MediaS3Configured()) {
    throw new Error("Vault face storage is not configured");
  }
  const validation = validateVaultFaceFile(input);
  if (!validation.ok) throw new Error(validation.message);

  const ext = extensionForMime(validation.mime);
  const objectKey = vaultViewcardStoragePath(input.projectId, ext);
  try {
    const signedUrl = await signedIi1S3MediaPutUrl({
      objectKey,
      contentType: validation.mime,
    });
    return { signedUrl, objectKey, mime: validation.mime, kind: validation.kind };
  } catch (e) {
    throw new Error(softVaultFaceStorageError(e));
  }
}

/** After client PUT, assert object exists and pin the viewcard. */
export async function completeManualVaultViewcard(input: {
  projectId: string;
  objectKey: string;
  contentType: string;
}): Promise<{ previewUrl: string; storagePath: string; kind: VaultFaceKind; mime: string }> {
  if (!ii1MediaS3Configured()) {
    throw new Error("Vault face storage is not configured");
  }
  const expectedPrefix = vaultViewcardPrefix(input.projectId);
  const key = String(input.objectKey || "").trim();
  if (!key.startsWith(expectedPrefix) || !key.slice(expectedPrefix.length).startsWith("face.")) {
    throw new Error("Invalid vault face key");
  }
  const validation = validateVaultFaceFile({
    contentType: input.contentType || mimeFromFaceKey(key),
    byteSize: 1,
  });
  if (!validation.ok) throw new Error(validation.message);

  const existing = await getIi1S3MediaObject({ objectKey: key });
  if (!existing) throw new Error("Upload not found; try again");

  return pinManualVaultViewcard({
    projectId: input.projectId,
    objectKey: key,
    mime: validation.mime,
    kind: validation.kind,
  });
}

/** Locate the stored face without pulling bytes (videos must not buffer through Vercel). */
export async function resolveManualVaultViewcardFace(
  projectId: string,
): Promise<{ objectKey: string; contentType: string; kind: VaultFaceKind } | null> {
  if (!ii1MediaS3Configured()) return null;
  const prefix = vaultViewcardPrefix(projectId);
  let keys: string[] = [];
  try {
    keys = await listIi1S3MediaKeys(prefix);
  } catch (e) {
    console.warn("[vault-viewcard] list failed:", softVaultFaceStorageError(e));
    return null;
  }
  const picked = pickManualVaultViewcardFaceKey(prefix, keys);
  if (picked) {
    const contentType = mimeFromFaceKey(picked);
    return { objectKey: picked, contentType, kind: kindFromMime(contentType) };
  }
  for (const ext of ["mp4", "webm", "mov", "m4v", "jpg", "jpeg", "png", "webp", "gif"]) {
    const objectKey = vaultViewcardStoragePath(projectId, ext === "jpeg" ? "jpg" : ext);
    try {
      const obj = await getIi1S3MediaObject({ objectKey });
      if (!obj) continue;
      const contentType =
        obj.contentType?.startsWith("image/") || obj.contentType?.startsWith("video/")
          ? obj.contentType
          : mimeFromFaceKey(objectKey);
      return { objectKey, contentType, kind: kindFromMime(contentType) };
    } catch {
      /* try next */
    }
  }
  return null;
}

/** Load the manual face bytes from AWS (stills only; clips use a signed GET). */
export async function loadManualVaultViewcardPng(
  projectId: string,
): Promise<{ bytes: Uint8Array; contentType: string; kind: VaultFaceKind } | null> {
  const face = await resolveManualVaultViewcardFace(projectId);
  if (!face) return null;
  try {
    const obj = await getIi1S3MediaObject({ objectKey: face.objectKey });
    if (!obj) return null;
    const contentType =
      obj.contentType?.startsWith("image/") || obj.contentType?.startsWith("video/")
        ? obj.contentType
        : face.contentType;
    return { bytes: obj.bytes, contentType, kind: kindFromMime(contentType) };
  } catch (e) {
    console.warn("[vault-viewcard] get failed:", softVaultFaceStorageError(e));
    return null;
  }
}
