/**
 * Browser helper: upload vault face (still or video) to AWS via viewcard API.
 * Small files go multipart; larger / video go presign → PUT → complete.
 */

import {
  VAULT_FACE_DIRECT_MAX_BYTES,
  softVaultFaceStorageError,
  validateVaultFaceFile,
} from "@/lib/projects/vault-face-media";

export type VaultFaceUploadResult = {
  cover_preview_url: string;
  cover_media_kind: "image" | "video";
  cover_mime?: string;
};

export async function uploadVaultFaceClient(
  projectId: string,
  file: File,
): Promise<VaultFaceUploadResult> {
  const validation = validateVaultFaceFile({
    contentType: file.type || "",
    byteSize: file.size,
    filename: file.name,
  });
  if (!validation.ok) throw new Error(validation.message);

  const usePresign =
    validation.kind === "video" || file.size > VAULT_FACE_DIRECT_MAX_BYTES;

  if (!usePresign) {
    const body = new FormData();
    body.set("still_file", file);
    const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/viewcard`, {
      method: "POST",
      body,
      credentials: "include",
    });
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
      cover_preview_url?: string;
      cover_media_kind?: string;
      cover_mime?: string;
    };
    if (res.status === 413 || data.code === "use_presign") {
      return uploadVaultFaceViaPresign(projectId, file, validation.mime);
    }
    if (!res.ok) {
      throw new Error(softVaultFaceStorageError(data.error || "Could not upload vault face"));
    }
    const url = String(data.cover_preview_url || "").trim();
    if (!url) throw new Error("Upload succeeded without preview URL");
    return {
      cover_preview_url: url,
      cover_media_kind: data.cover_media_kind === "video" ? "video" : "image",
      cover_mime: data.cover_mime,
    };
  }

  return uploadVaultFaceViaPresign(projectId, file, validation.mime);
}

async function uploadVaultFaceViaPresign(
  projectId: string,
  file: File,
  mime: string,
): Promise<VaultFaceUploadResult> {
  const presignRes = await fetch(`/api/projects/${encodeURIComponent(projectId)}/viewcard`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: "presign",
      content_type: mime,
      byte_size: file.size,
      filename: file.name,
    }),
  });
  const presign = (await presignRes.json().catch(() => ({}))) as {
    error?: string;
    signedUrl?: string;
    object_key?: string;
    content_type?: string;
  };
  if (!presignRes.ok) {
    throw new Error(softVaultFaceStorageError(presign.error || "Could not start upload"));
  }
  const signedUrl = String(presign.signedUrl || "");
  const objectKey = String(presign.object_key || "");
  if (!signedUrl || !objectKey) throw new Error("Signed upload missing");

  const put = await fetch(signedUrl, {
    method: "PUT",
    headers: { "Content-Type": String(presign.content_type || mime) },
    body: file,
  });
  if (!put.ok) {
    throw new Error(softVaultFaceStorageError("Could not upload vault face to storage"));
  }

  const completeRes = await fetch(`/api/projects/${encodeURIComponent(projectId)}/viewcard`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: "complete",
      object_key: objectKey,
      content_type: String(presign.content_type || mime),
    }),
  });
  const data = (await completeRes.json().catch(() => ({}))) as {
    error?: string;
    cover_preview_url?: string;
    cover_media_kind?: string;
    cover_mime?: string;
  };
  if (!completeRes.ok) {
    throw new Error(softVaultFaceStorageError(data.error || "Could not finish vault face upload"));
  }
  const url = String(data.cover_preview_url || "").trim();
  if (!url) throw new Error("Upload succeeded without preview URL");
  return {
    cover_preview_url: url,
    cover_media_kind: data.cover_media_kind === "video" ? "video" : "image",
    cover_mime: data.cover_mime,
  };
}
