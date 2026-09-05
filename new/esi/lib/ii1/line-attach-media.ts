/**
 * Line attach media: product limits + body encoding.
 *
 * Rule: up to 5 media items total per Line (images + videos combined).
 * Videos: at most 1, max 25 MB, max ~30s (client duration check when available).
 * Images: max 6 MB each. Multi-select from Library picks up to the remaining slots.
 *
 * Media URLs live as trailing body lines so existing Line storage stays text-only.
 */

export const II1_LINE_ATTACH_MAX_ITEMS = 5;
export const II1_LINE_ATTACH_MAX_VIDEOS = 1;
export const II1_LINE_ATTACH_MAX_IMAGE_BYTES = 6 * 1024 * 1024;
export const II1_LINE_ATTACH_MAX_VIDEO_BYTES = 25 * 1024 * 1024;
export const II1_LINE_ATTACH_MAX_VIDEO_SECONDS = 30;

export type Ii1LineAttachKind = "image" | "video";

export type Ii1LineAttachItem = {
  url: string;
  kind: Ii1LineAttachKind;
  /** Local object URL for composer preview before/while uploading. */
  previewUrl?: string;
};

const MEDIA_URL_RE =
  /^(?:\/api\/moments\/media\?[^\s]+|https?:\/\/\S+\.(?:png|jpe?g|webp|gif|mp4|webm|mov)(?:\?[^\s]*)?)$/i;

export function isLineMediaUrl(raw: string): boolean {
  const t = String(raw || "").trim();
  if (!t || t.includes("\n") || /\s/.test(t)) return false;
  return MEDIA_URL_RE.test(t);
}

export function inferLineAttachKind(url: string, mime?: string | null): Ii1LineAttachKind {
  const m = String(mime || "").toLowerCase();
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("image/")) return "image";
  const u = String(url || "").toLowerCase();
  if (/\.(mp4|webm|mov)(\?|$)/i.test(u)) return "video";
  return "image";
}

/** Split caption text from trailing media URL lines. */
export function splitLineBodyMedia(body: string): { text: string; media: Ii1LineAttachItem[] } {
  const lines = String(body || "")
    .replace(/\r\n/g, "\n")
    .split("\n");
  const media: Ii1LineAttachItem[] = [];
  let cut = lines.length;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const row = lines[i]!.trim();
    if (!row) {
      cut = i;
      continue;
    }
    if (isLineMediaUrl(row) && media.length < II1_LINE_ATTACH_MAX_ITEMS) {
      media.unshift({ url: row, kind: inferLineAttachKind(row) });
      cut = i;
      continue;
    }
    break;
  }
  const text = lines.slice(0, cut).join("\n").trimEnd();
  return { text, media };
}

/** Merge caption + media URLs into a shippable Line body (media last). */
export function joinLineBodyMedia(text: string, media: Ii1LineAttachItem[]): string {
  const caption = String(text || "").replace(/\0/g, "").replace(/\r\n/g, "\n").trim();
  const urls = media
    .map((m) => String(m.url || "").trim())
    .filter((u) => isLineMediaUrl(u))
    .slice(0, II1_LINE_ATTACH_MAX_ITEMS);
  if (!caption && urls.length === 0) return "";
  if (!urls.length) return caption;
  if (!caption) return urls.join("\n");
  return `${caption}\n${urls.join("\n")}`;
}

export type LineAttachValidateOk = { ok: true };
export type LineAttachValidateErr = { ok: false; message: string };

export function validateLineAttachFile(
  file: File,
  current: Ii1LineAttachItem[],
): LineAttachValidateOk | LineAttachValidateErr {
  const kind: Ii1LineAttachKind | null = file.type.startsWith("image/")
    ? "image"
    : file.type.startsWith("video/")
      ? "video"
      : null;
  if (!kind) {
    return { ok: false, message: "Attach an image or short video" };
  }
  if (current.length >= II1_LINE_ATTACH_MAX_ITEMS) {
    return { ok: false, message: `Up to ${II1_LINE_ATTACH_MAX_ITEMS} media per Line` };
  }
  if (kind === "video") {
    const videos = current.filter((m) => m.kind === "video").length;
    if (videos >= II1_LINE_ATTACH_MAX_VIDEOS) {
      return { ok: false, message: `Only ${II1_LINE_ATTACH_MAX_VIDEOS} video per Line` };
    }
    if (file.size <= 0 || file.size > II1_LINE_ATTACH_MAX_VIDEO_BYTES) {
      return {
        ok: false,
        message: `Video must be under ${Math.round(II1_LINE_ATTACH_MAX_VIDEO_BYTES / (1024 * 1024))} MB`,
      };
    }
  } else if (file.size <= 0 || file.size > II1_LINE_ATTACH_MAX_IMAGE_BYTES) {
    return {
      ok: false,
      message: `Image must be under ${Math.round(II1_LINE_ATTACH_MAX_IMAGE_BYTES / (1024 * 1024))} MB`,
    };
  }
  return { ok: true };
}

/** Images only. Mixed image+video accept often forces single-select on iOS. */
export function lineAttachImageAcceptAttr(): string {
  return "image/*";
}

export function lineAttachVideoAcceptAttr(): string {
  return "video/mp4,video/webm,video/quicktime";
}

/** @deprecated Prefer image/video-specific accept attrs for multi-select. */
export function lineAttachAcceptAttr(): string {
  return `${lineAttachImageAcceptAttr()},${lineAttachVideoAcceptAttr()}`;
}

export function lineAttachHint(remainingSlots: number): string {
  const n = Math.max(0, remainingSlots);
  return `Up to ${II1_LINE_ATTACH_MAX_ITEMS} media (${II1_LINE_ATTACH_MAX_VIDEOS} video, max ${II1_LINE_ATTACH_MAX_VIDEO_SECONDS}s). Pick up to ${n} from Library at once.`;
}
