/**
 * Instagram Content Publishing size caps (Graph API / IG media).
 * Used for Beta Lounge chat media and Beta Hub report attachments.
 *
 * Images: 8 MB. Videos (Stories / Reels / carousel video): 100 MB.
 * Carousel: up to 10 items.
 */

export const INSTAGRAM_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
export const INSTAGRAM_VIDEO_MAX_BYTES = 100 * 1024 * 1024;
export const INSTAGRAM_MEDIA_MAX_PER_POST = 10;

export const INSTAGRAM_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export const INSTAGRAM_VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
]);

export const INSTAGRAM_MEDIA_MIME_TYPES = new Set([
  ...INSTAGRAM_IMAGE_MIME_TYPES,
  ...INSTAGRAM_VIDEO_MIME_TYPES,
]);

export const INSTAGRAM_MEDIA_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm";

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
};

export function normalizeMediaMime(raw: string): string {
  return raw.split(";")[0]?.trim().toLowerCase() ?? "";
}

export function isInstagramImageMime(mime: string): boolean {
  return INSTAGRAM_IMAGE_MIME_TYPES.has(normalizeMediaMime(mime));
}

export function isInstagramVideoMime(mime: string): boolean {
  return INSTAGRAM_VIDEO_MIME_TYPES.has(normalizeMediaMime(mime));
}

export function isInstagramMediaMime(mime: string): boolean {
  return INSTAGRAM_MEDIA_MIME_TYPES.has(normalizeMediaMime(mime));
}

export function maxBytesForInstagramMime(mime: string): number {
  const normalized = normalizeMediaMime(mime);
  if (INSTAGRAM_VIDEO_MIME_TYPES.has(normalized)) return INSTAGRAM_VIDEO_MAX_BYTES;
  if (INSTAGRAM_IMAGE_MIME_TYPES.has(normalized)) return INSTAGRAM_IMAGE_MAX_BYTES;
  return 0;
}

export function extensionForInstagramMime(mime: string): string | null {
  return EXT_BY_MIME[normalizeMediaMime(mime)] ?? null;
}

export type InstagramMediaValidationOk = {
  ok: true;
  mime: string;
  maxBytes: number;
  kind: "image" | "video";
};

export type InstagramMediaValidationErr = {
  ok: false;
  message: string;
};

export type InstagramMediaValidation = InstagramMediaValidationOk | InstagramMediaValidationErr;

/** Validate a single file against Instagram publishing size/MIME limits. */
export function validateInstagramMediaFile(input: {
  contentType: string;
  byteSize: number;
}): InstagramMediaValidation {
  const mime = normalizeMediaMime(input.contentType);
  if (!isInstagramMediaMime(mime)) {
    return {
      ok: false,
      message: "Media must be an image (JPEG/PNG/WebP/GIF) or video (MP4/MOV/WebM)",
    };
  }
  if (!Number.isFinite(input.byteSize) || input.byteSize <= 0) {
    return { ok: false, message: "Empty file" };
  }
  const maxBytes = maxBytesForInstagramMime(mime);
  if (input.byteSize > maxBytes) {
    return {
      ok: false,
      message: isInstagramVideoMime(mime)
        ? "Video must be 100 MB or smaller (Instagram limit)"
        : "Image must be 8 MB or smaller (Instagram limit)",
    };
  }
  return {
    ok: true,
    mime,
    maxBytes,
    kind: isInstagramVideoMime(mime) ? "video" : "image",
  };
}

/** Validate a batch (carousel-style) of media files. */
export function validateInstagramMediaBatch(
  files: Array<{ contentType: string; byteSize: number }>,
): InstagramMediaValidationErr | { ok: true; items: InstagramMediaValidationOk[] } {
  if (files.length <= 0) {
    return { ok: false, message: "At least one file is required" };
  }
  if (files.length > INSTAGRAM_MEDIA_MAX_PER_POST) {
    return {
      ok: false,
      message: `At most ${INSTAGRAM_MEDIA_MAX_PER_POST} images/videos per message (Instagram carousel limit)`,
    };
  }
  const items: InstagramMediaValidationOk[] = [];
  for (const file of files) {
    const result = validateInstagramMediaFile(file);
    if (!result.ok) return result;
    items.push(result);
  }
  return { ok: true, items };
}

export function formatInstagramMediaHint(): string {
  return "Images ≤ 8 MB, videos ≤ 100 MB (Instagram limits). Up to 10 files.";
}
