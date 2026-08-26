/**
 * II.I process lane media: 20 moments per T lane.
 * 2026 consumer caps: images 30 MB, videos 300 MB (Graph Reels/feed). Stories-era 8/100 is retired here.
 */

import { II1_PROCESS_MAX_STEPS } from "@/lib/morpho/post-formats";

export const II1_LANE_MEDIA_MAX = II1_PROCESS_MAX_STEPS;
export const II1_IMAGE_MAX_BYTES = 30 * 1024 * 1024;
export const II1_VIDEO_MAX_BYTES = 300 * 1024 * 1024;

/** Phone Photos: broad accept so iOS can multi-select without adding S first. */
export const II1_PROCESS_MEDIA_ACCEPT = "image/*,video/*,image/heic,image/heif,.heic,.heif";

const IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/pjpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);

const VIDEO_MIME = new Set(["video/mp4", "video/quicktime", "video/webm", "video/x-m4v"]);

export type Ii1MediaValidationOk = {
  ok: true;
  mime: string;
  maxBytes: number;
  kind: "image" | "video";
};

export type Ii1MediaValidationErr = {
  ok: false;
  message: string;
};

export function formatIi1ProcessMediaHint(): string {
  return "Images up to 30 MB · videos up to 300 MB · 1 to 20 stamps on a lane";
}

export function ii1ProcessImageMaxBytes(): number {
  return II1_IMAGE_MAX_BYTES;
}

export function ii1ProcessVideoMaxBytes(): number {
  return II1_VIDEO_MAX_BYTES;
}

export function sniffIi1MediaMime(contentType: string, filename = ""): string {
  const mime = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (mime === "image/jpg" || mime === "image/pjpeg") return "image/jpeg";
  if (mime && mime !== "application/octet-stream") return mime;
  const name = filename.toLowerCase();
  if (/\.(jpe?g)$/.test(name)) return "image/jpeg";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  if (name.endsWith(".heic") || name.endsWith(".heif")) return "image/heic";
  if (name.endsWith(".mp4") || name.endsWith(".m4v")) return "video/mp4";
  if (name.endsWith(".mov")) return "video/quicktime";
  if (name.endsWith(".webm")) return "video/webm";
  return "";
}

export function validateIi1ProcessFile(input: {
  contentType: string;
  byteSize: number;
  filename?: string;
}): Ii1MediaValidationOk | Ii1MediaValidationErr {
  const mime = sniffIi1MediaMime(input.contentType, input.filename);
  const isImage = IMAGE_MIME.has(mime) || mime.startsWith("image/");
  const isVideo = VIDEO_MIME.has(mime) || mime.startsWith("video/");
  if (!isImage && !isVideo) {
    return { ok: false, message: "Pick a photo or video from your library" };
  }
  if (!Number.isFinite(input.byteSize) || input.byteSize <= 0) {
    return { ok: false, message: "Empty file" };
  }
  const kind: "image" | "video" = isVideo ? "video" : "image";
  const maxBytes = kind === "video" ? II1_VIDEO_MAX_BYTES : II1_IMAGE_MAX_BYTES;
  if (input.byteSize > maxBytes) {
    return {
      ok: false,
      message:
        kind === "video" ? "Video must be 300 MB or smaller" : "Image must be 30 MB or smaller",
    };
  }
  return { ok: true, mime: mime || (kind === "video" ? "video/mp4" : "image/jpeg"), maxBytes, kind };
}

export function validateIi1LaneMediaBatch(
  files: Array<{ contentType: string; byteSize: number; filename?: string }>,
  alreadyOnLane = 0,
): Ii1MediaValidationErr | { ok: true; items: Ii1MediaValidationOk[] } {
  if (files.length <= 0) {
    return { ok: false, message: "At least one photo or video is required" };
  }
  const filled = Math.max(0, Math.floor(alreadyOnLane));
  if (filled >= II1_LANE_MEDIA_MAX) {
    return { ok: false, message: `This lane already has ${II1_LANE_MEDIA_MAX} moments` };
  }
  if (filled + files.length > II1_LANE_MEDIA_MAX) {
    return {
      ok: false,
      message: `A lane can hold ${II1_LANE_MEDIA_MAX} moments. You can add ${II1_LANE_MEDIA_MAX - filled} more.`,
    };
  }
  const items: Ii1MediaValidationOk[] = [];
  for (const file of files) {
    const result = validateIi1ProcessFile(file);
    if (!result.ok) return result;
    items.push(result);
  }
  return { ok: true, items };
}

/** Keep what fits on the lane; caller can warn about skipped extras. */
export function takeIi1LaneFiles<T>(files: T[], alreadyOnLane: number): {
  kept: T[];
  skipped: number;
  remaining: number;
} {
  const remaining = Math.max(0, II1_LANE_MEDIA_MAX - Math.max(0, Math.floor(alreadyOnLane)));
  if (remaining <= 0) return { kept: [], skipped: files.length, remaining: 0 };
  if (files.length <= remaining) return { kept: files, skipped: 0, remaining: remaining - files.length };
  return {
    kept: files.slice(0, remaining),
    skipped: files.length - remaining,
    remaining: 0,
  };
}

/**
 * Place N new files on a T lane without replacing filled S cells.
 * Extends the timeline when the next slot is past the current column count.
 * You do not add S first: picking 12 files grows the lane to 12.
 */
export function assignIi1LaneSlots(opts: {
  stepCount: number;
  filledSteps: Iterable<number>;
  fileCount: number;
  /** Prefer this S when it is empty (Library on an empty cell). Ignored when filled. */
  preferStart?: number;
  maxSteps?: number;
}): { ok: true; slots: number[]; nextStepCount: number } | { ok: false; message: string } {
  const maxSteps = opts.maxSteps ?? II1_LANE_MEDIA_MAX;
  const fileCount = Math.max(0, Math.floor(opts.fileCount));
  if (fileCount <= 0) {
    return { ok: false, message: "At least one photo or video is required" };
  }
  const filled = new Set(
    [...opts.filledSteps].map((n) => Math.max(0, Math.floor(n))).filter((n) => n < maxSteps),
  );
  if (filled.size + fileCount > maxSteps) {
    return {
      ok: false,
      message: `A lane can hold ${maxSteps} moments. You can add ${Math.max(0, maxSteps - filled.size)} more.`,
    };
  }

  const occupied = new Set(filled);
  const slots: number[] = [];
  let cursor = 0;
  const prefer = opts.preferStart;
  if (prefer != null && Number.isFinite(prefer) && prefer >= 0 && !occupied.has(Math.floor(prefer))) {
    cursor = Math.floor(prefer);
  } else {
    while (occupied.has(cursor)) cursor += 1;
  }

  while (slots.length < fileCount) {
    while (occupied.has(cursor)) cursor += 1;
    if (cursor >= maxSteps) {
      return { ok: false, message: `A lane can hold ${maxSteps} moments` };
    }
    slots.push(cursor);
    occupied.add(cursor);
    cursor += 1;
  }

  const last = slots[slots.length - 1] ?? 0;
  return {
    ok: true,
    slots,
    nextStepCount: Math.max(opts.stepCount, last + 1),
  };
}
