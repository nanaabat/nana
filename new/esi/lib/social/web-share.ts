/**
 * Reliable Web Share for II.I (Instagram-like).
 *
 * iOS Safari rejects `files` combined with `url`/`text` and often shows a native
 * "Can't send media" alert. Always canShare the exact payload before share(),
 * prefer files-only for media, and fall back to link/clipboard.
 */

export type WebShareOutcome =
  | "shared_file"
  | "shared_link"
  | "copied"
  | "cancelled"
  | "unavailable";

/** Soft max for a single shareable still (bytes). Larger blobs flake on iOS. */
export const II1_SHARE_FILE_MAX_BYTES = 8 * 1024 * 1024;
/** Soft max for a short play-video share (bytes). */
export const II1_SHARE_VIDEO_MAX_BYTES = 48 * 1024 * 1024;

const SHAREABLE_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const SHAREABLE_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
]);

export type FilesOnlyShareOutcome = "shared" | "cancelled" | "unavailable";

export function isShareAbortError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const name = "name" in err ? String((err as { name?: unknown }).name) : "";
  return name === "AbortError";
}

export function isShareableImageFile(
  file: File | null | undefined,
  maxBytes: number = II1_SHARE_FILE_MAX_BYTES,
): boolean {
  if (!file || file.size <= 0 || file.size > maxBytes) return false;
  const type = (file.type || "").toLowerCase().trim();
  if (!type.startsWith("image/")) return false;
  return SHAREABLE_IMAGE_TYPES.has(type) || type === "image/jpg";
}

export function isShareableVideoFile(
  file: File | null | undefined,
  maxBytes: number = II1_SHARE_VIDEO_MAX_BYTES,
): boolean {
  if (!file || file.size <= 0 || file.size > maxBytes) return false;
  const type = (file.type || "").toLowerCase().trim();
  return SHAREABLE_VIDEO_TYPES.has(type);
}

/** Image or short video suitable for a files-only share sheet. */
export function isShareableMediaFile(file: File | null | undefined): boolean {
  return isShareableImageFile(file) || isShareableVideoFile(file);
}

/** Exact files-only payload. Do not add url/text here (breaks iOS). */
export function buildFilesOnlyShareData(files: File | File[]): ShareData {
  const list = Array.isArray(files) ? files : [files];
  return { files: list };
}

/**
 * Share media via the OS sheet with files only (Save Image / Photos).
 * Never attaches url/text (iOS "Can't send media"). Never falls back to link.
 */
export async function shareFilesOnly(files: File[]): Promise<FilesOnlyShareOutcome> {
  const usable = files.filter((f) => isShareableMediaFile(f));
  if (usable.length === 0) return "unavailable";

  const shareFn =
    typeof navigator !== "undefined" && typeof navigator.share === "function"
      ? navigator.share.bind(navigator)
      : null;
  if (!shareFn) return "unavailable";

  const data = buildFilesOnlyShareData(usable);
  if (!canShareExact(data)) {
    /* Some engines accept one file when a batch fails. */
    if (usable.length > 1) {
      const single = buildFilesOnlyShareData(usable[0]);
      if (!canShareExact(single)) return "unavailable";
      try {
        await shareFn(single);
        return "shared";
      } catch (err) {
        if (isShareAbortError(err)) return "cancelled";
        return "unavailable";
      }
    }
    return "unavailable";
  }

  try {
    await shareFn(data);
    return "shared";
  } catch (err) {
    if (isShareAbortError(err)) return "cancelled";
    return "unavailable";
  }
}

export function buildLinkShareData(input: {
  title?: string;
  text?: string;
  url: string;
}): ShareData {
  const data: ShareData = { url: input.url };
  if (input.title?.trim()) data.title = input.title.trim();
  if (input.text?.trim()) data.text = input.text.trim();
  return data;
}

export function canShareExact(data: ShareData): boolean {
  if (typeof navigator === "undefined") return false;
  if (typeof navigator.canShare !== "function") return false;
  try {
    return navigator.canShare(data);
  } catch {
    return false;
  }
}

/**
 * Share a still when possible; otherwise share the permalink (or copy it).
 * Never leaves an uncaught rejection. File share uses files-only on all platforms.
 */
export async function shareFileOrLink(input: {
  file?: File | null;
  title?: string;
  text: string;
  url: string;
  /** When true, skip file attempt and go straight to link (caller already knows). */
  preferLink?: boolean;
}): Promise<WebShareOutcome> {
  const shareFn =
    typeof navigator !== "undefined" && typeof navigator.share === "function"
      ? navigator.share.bind(navigator)
      : null;

  if (!input.preferLink && input.file && isShareableMediaFile(input.file) && shareFn) {
    const fileData = buildFilesOnlyShareData(input.file);
    if (canShareExact(fileData)) {
      try {
        await shareFn(fileData);
        return "shared_file";
      } catch (err) {
        if (isShareAbortError(err)) return "cancelled";
        /* fall through to link share */
      }
    }
  }

  const linkData = buildLinkShareData({
    title: input.title,
    text: input.text,
    url: input.url,
  });

  if (shareFn) {
    const linkOk = typeof navigator.canShare !== "function" || canShareExact(linkData);
    if (linkOk) {
      try {
        await shareFn(linkData);
        return "shared_link";
      } catch (err) {
        if (isShareAbortError(err)) return "cancelled";
        /* fall through to clipboard */
      }
    }
  }

  const clip =
    typeof navigator !== "undefined" && navigator.clipboard?.writeText
      ? navigator.clipboard.writeText.bind(navigator.clipboard)
      : null;
  if (clip) {
    try {
      await clip(input.text?.trim() || input.url);
      return "copied";
    } catch {
      return "unavailable";
    }
  }

  return "unavailable";
}

/** Link-only share (native sheet) with clipboard fallback. */
export async function shareLinkOnly(input: {
  title?: string;
  text: string;
  url: string;
}): Promise<WebShareOutcome> {
  return shareFileOrLink({ ...input, file: null, preferLink: true });
}
