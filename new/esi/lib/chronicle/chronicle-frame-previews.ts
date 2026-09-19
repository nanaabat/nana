import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import {
  inferChroniclePreviewMime,
  pickChroniclePreviewFile,
  stateInlinePreviewUrl,
  type ChroniclePreviewFilePick,
} from "@/lib/utils/state-display";

type PreviewRef = {
  previewUrl: string;
  previewKind: Exclude<PublicChronicleFrame["previewKind"], "none">;
};

/**
 * Same-origin Chronicle still for a state row.
 * Do not require signed_url: timeline queries never sign files, and signed URLs expire / fail in img tags.
 */
export function inlinePreviewFromStateFiles(
  stateId: string,
  files: ChroniclePreviewFilePick[] | null | undefined,
): PreviewRef | null {
  const id = String(stateId || "").trim();
  if (!id) return null;
  const file = pickChroniclePreviewFile(files);
  if (!file) return null;
  const mime = inferChroniclePreviewMime(file);
  return {
    previewUrl: stateInlinePreviewUrl(id),
    previewKind: mime.startsWith("video/") ? "video" : "image",
  };
}

/** Thumb src for vault chain / rail. Any resolved preview URL is usable (kind may be missing). */
export function chronicleFrameThumbSrc(frame: {
  previewUrl?: string | null;
  previewKind?: string | null;
}): string | null {
  const url = String(frame.previewUrl || "").trim();
  return url || null;
}

export function latestChronicleThumbSrc(
  frames: Array<{ previewUrl?: string | null; previewKind?: string | null }>,
): string | null {
  for (let i = frames.length - 1; i >= 0; i--) {
    const src = chronicleFrameThumbSrc(frames[i]);
    if (src) return src;
  }
  return null;
}

/** Preserve record identity: a missing capture must not borrow another moment's image. */
export function cascadeChronicleFramePreviews(frames: PublicChronicleFrame[]): PublicChronicleFrame[] {
  return frames;
}

/** Kept for existing callers; a vault cover is not a historical moment capture. */
export function applyTipPreviewFallback(
  frames: PublicChronicleFrame[],
  _tip: PreviewRef | null,
): PublicChronicleFrame[] {
  return frames;
}
