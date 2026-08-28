import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

type PreviewRef = {
  previewUrl: string;
  previewKind: Exclude<PublicChronicleFrame["previewKind"], "none">;
};

/**
 * Echo CMD rows often lack their own viewport still. Carry the last known preview forward
 * so scrubbing stays visual (same pattern as social story reels).
 */
export function cascadeChronicleFramePreviews(frames: PublicChronicleFrame[]): PublicChronicleFrame[] {
  let last: PreviewRef | null = null;
  return frames.map((frame) => {
    if (frame.previewUrl && frame.previewKind !== "none") {
      last = {
        previewUrl: frame.previewUrl,
        previewKind: frame.previewKind as PreviewRef["previewKind"],
      };
      return frame;
    }
    if (last && (frame.eventKind === "action" || frame.eventKind === "decision")) {
      return {
        ...frame,
        previewUrl: last.previewUrl,
        previewKind: last.previewKind,
      };
    }
    return frame;
  });
}

/** Fill action frames that still have no preview from the vault tip still (if any). */
export function applyTipPreviewFallback(
  frames: PublicChronicleFrame[],
  tip: PreviewRef | null,
): PublicChronicleFrame[] {
  if (!tip) return frames;
  return frames.map((frame) => {
    if (frame.previewUrl && frame.previewKind !== "none") return frame;
    return {
      ...frame,
      previewUrl: tip.previewUrl,
      previewKind: tip.previewKind,
    };
  });
}
