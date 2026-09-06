/**
 * Pure vault-face mime / size rules (safe for client + server).
 */

export const VAULT_FACE_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
/** Short clips (Pinterest-like). Client uploads via presign when over direct max. */
export const VAULT_FACE_VIDEO_MAX_BYTES = 80 * 1024 * 1024;
/** Multipart through the API route stays under typical edge body limits. */
export const VAULT_FACE_DIRECT_MAX_BYTES = 3 * 1024 * 1024 + 512 * 1024;

const IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/pjpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const VIDEO_MIME = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-m4v",
]);

export type VaultFaceKind = "image" | "video";

export function extensionForMime(mime: string): string {
  const m = mime.toLowerCase();
  if (m.includes("png")) return "png";
  if (m.includes("webp")) return "webp";
  if (m.includes("gif")) return "gif";
  if (m.includes("webm")) return "webm";
  if (m.includes("quicktime") || m.includes("mov")) return "mov";
  if (m.includes("mp4") || m.includes("m4v") || m.startsWith("video/")) return "mp4";
  return "jpg";
}

export function sniffVaultFaceMime(contentType: string, filename = ""): string {
  const mime = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (mime === "image/jpg" || mime === "image/pjpeg") return "image/jpeg";
  if (mime && mime !== "application/octet-stream") return mime;
  const name = filename.toLowerCase();
  if (/\.(jpe?g)$/.test(name)) return "image/jpeg";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  if (name.endsWith(".mp4") || name.endsWith(".m4v")) return "video/mp4";
  if (name.endsWith(".mov")) return "video/quicktime";
  if (name.endsWith(".webm")) return "video/webm";
  return "";
}

export function validateVaultFaceFile(input: {
  contentType: string;
  byteSize: number;
  filename?: string;
}):
  | { ok: true; mime: string; kind: VaultFaceKind; maxBytes: number }
  | { ok: false; message: string } {
  const mime = sniffVaultFaceMime(input.contentType, input.filename);
  const isImage = IMAGE_MIME.has(mime) || mime.startsWith("image/");
  const isVideo = VIDEO_MIME.has(mime) || mime.startsWith("video/");
  if (!isImage && !isVideo) {
    return { ok: false, message: "Pick a photo or short video (mp4, webm, mov)" };
  }
  if (!Number.isFinite(input.byteSize) || input.byteSize <= 0) {
    return { ok: false, message: "Empty file" };
  }
  const kind: VaultFaceKind = isVideo ? "video" : "image";
  const maxBytes = kind === "video" ? VAULT_FACE_VIDEO_MAX_BYTES : VAULT_FACE_IMAGE_MAX_BYTES;
  if (input.byteSize > maxBytes) {
    return {
      ok: false,
      message:
        kind === "video"
          ? "Video too large (max 80MB)"
          : "Image too large (max 8MB)",
    };
  }
  return { ok: true, mime: mime || (kind === "video" ? "video/mp4" : "image/jpeg"), kind, maxBytes };
}

export function softVaultFaceStorageError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || "Upload failed");
  if (/not configured|ESI_II1_MEDIA|credentials|AccessDenied|InvalidAccessKey/i.test(raw)) {
    return "Vault face storage is not available right now.";
  }
  if (/name resolution|ENOTFOUND|ECONNREFUSED|fetch failed|network|Timed out|timeout/i.test(raw)) {
    return "Could not reach vault face storage. Check connection and try again.";
  }
  if (/SUPABASE|state-files/i.test(raw)) {
    return "Could not reach vault face storage. Try again.";
  }
  return raw;
}

export const VAULT_FACE_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov";
