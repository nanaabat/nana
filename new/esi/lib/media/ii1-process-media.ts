/**
 * II.I process lane media: Instagram per-file size/MIME, 20 moments per T lane.
 */

import {
  INSTAGRAM_IMAGE_MAX_BYTES,
  INSTAGRAM_MEDIA_ACCEPT,
  INSTAGRAM_VIDEO_MAX_BYTES,
  validateInstagramMediaFile,
  type InstagramMediaValidationErr,
  type InstagramMediaValidationOk,
} from "@/lib/media/instagram-limits";
import { II1_PROCESS_MAX_STEPS } from "@/lib/morpho/post-formats";

export const II1_LANE_MEDIA_MAX = II1_PROCESS_MAX_STEPS;
export { INSTAGRAM_MEDIA_ACCEPT as II1_PROCESS_MEDIA_ACCEPT };

export function formatIi1ProcessMediaHint(): string {
  return "Images ≤ 8 MB · videos ≤ 100 MB · up to 20 moments on a lane";
}

export function validateIi1LaneMediaBatch(
  files: Array<{ contentType: string; byteSize: number }>,
  alreadyOnLane = 0,
): InstagramMediaValidationErr | { ok: true; items: InstagramMediaValidationOk[] } {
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
  const items: InstagramMediaValidationOk[] = [];
  for (const file of files) {
    const result = validateInstagramMediaFile(file);
    if (!result.ok) return result;
    items.push(result);
  }
  return { ok: true, items };
}

/**
 * Place N new files on a T lane without replacing filled S cells.
 * Extends the timeline when the next slot is past the current column count.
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

export function ii1ProcessImageMaxBytes(): number {
  return INSTAGRAM_IMAGE_MAX_BYTES;
}

export function ii1ProcessVideoMaxBytes(): number {
  return INSTAGRAM_VIDEO_MAX_BYTES;
}
