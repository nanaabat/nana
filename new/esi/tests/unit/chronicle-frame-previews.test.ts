import { describe, expect, it } from "vitest";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";
import {
  applyTipPreviewFallback,
  cascadeChronicleFramePreviews,
} from "@/lib/chronicle/chronicle-frame-previews";

function frame(partial: Partial<PublicChronicleFrame> & { stateId: string; label: string }): PublicChronicleFrame {
  return {
    previewUrl: null,
    previewKind: "none",
    createdAt: "2026-01-01T00:00:00.000Z",
    index: 1,
    ...partial,
  };
}

describe("chronicle frame previews", () => {
  it("cascades the last viewport still onto later CMD rows", () => {
    const frames = cascadeChronicleFramePreviews([
      frame({
        stateId: "a",
        label: "V01",
        previewUrl: "/api/projects/p/ooo/viewport/preview?client_event_id=a",
        previewKind: "image",
        eventKind: "action",
      }),
      frame({ stateId: "b", label: "V02", eventKind: "action" }),
      frame({ stateId: "c", label: "V03", eventKind: "action" }),
    ]);
    expect(frames[1].previewUrl).toContain("client_event_id=a");
    expect(frames[2].previewKind).toBe("image");
  });

  it("applies vault tip preview when no frame has a still", () => {
    const frames = applyTipPreviewFallback(
      [frame({ stateId: "x", label: "CMD", eventKind: "action" })],
      { previewUrl: "/api/states/tip/preview-inline", previewKind: "image" },
    );
    expect(frames[0].previewUrl).toBe("/api/states/tip/preview-inline");
    expect(frames[0].previewKind).toBe("image");
  });

  it("cascade then tip fills CMD rows without their own PNG", () => {
    const cascaded = cascadeChronicleFramePreviews([
      frame({ stateId: "a", label: "Seal", eventKind: "decision" }),
      frame({ stateId: "b", label: "Copy", eventKind: "action" }),
      frame({ stateId: "c", label: "Extrude", eventKind: "action" }),
    ]);
    const filled = applyTipPreviewFallback(cascaded, {
      previewUrl: "/api/projects/p/ooo/viewport/preview?client_event_id=tip",
      previewKind: "image",
    });
    expect(filled[1].previewUrl).toContain("client_event_id=tip");
    expect(filled[2].previewKind).toBe("image");
  });
});
