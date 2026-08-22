import type { ProcessStampRecord } from "@/types/profile";

/** True when a moment can render a profile/feed tile (not a black caption-only card). */
export function momentHasVisualContent(input: {
  mediaUrl?: string | null;
  mediaSlides?: Array<{ url?: string | null }> | null;
  processStamps?: ProcessStampRecord[] | null;
}): boolean {
  const url = typeof input.mediaUrl === "string" ? input.mediaUrl.trim() : "";
  if (url.length > 0) return true;
  if (input.mediaSlides?.some((s) => typeof s?.url === "string" && s.url.trim().length > 0)) {
    return true;
  }
  if (
    input.processStamps?.some(
      (s) =>
        (typeof s.faceMediaUrl === "string" && s.faceMediaUrl.trim().length > 0) ||
        s.options?.some((o) => typeof o.mediaUrl === "string" && o.mediaUrl.trim().length > 0),
    )
  ) {
    return true;
  }
  return false;
}
