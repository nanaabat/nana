import { describe, expect, it } from "vitest";
import {
  pickVerseTripMedia,
  verseFaceFallback,
  versePostId,
} from "@/lib/vaultverse/verse-feed";
import type { PublicChronicleFrame } from "@/lib/db/public-chronicle";

function frame(
  partial: Partial<PublicChronicleFrame> & Pick<PublicChronicleFrame, "stateId" | "label" | "index">,
): PublicChronicleFrame {
  return {
    previewUrl: null,
    previewKind: "none",
    createdAt: "2026-09-06T12:00:00.000Z",
    isLatest: false,
    eventKind: "action",
    ...partial,
  };
}

describe("verse trip media", () => {
  it("prefers Seal tip stills plus moments that led to them", () => {
    const frames = [
      frame({
        stateId: "m1",
        oooEventId: "m1",
        label: "Extrude",
        index: 1,
        previewUrl: "/m1.png",
        previewKind: "image",
        createdAt: "2026-09-06T10:00:00.000Z",
      }),
      frame({
        stateId: "m2",
        oooEventId: "m2",
        label: "Fillet",
        index: 2,
        previewUrl: "/m2.png",
        previewKind: "image",
        createdAt: "2026-09-06T11:00:00.000Z",
      }),
      frame({
        stateId: "s1",
        oooEventId: "s1",
        label: "Seal tip",
        index: 3,
        isSealTip: true,
        previewUrl: "/s1-studio.png",
        previewKind: "image",
        createdAt: "2026-09-06T12:00:00.000Z",
      }),
    ];

    const picks = pickVerseTripMedia(frames, { maxPerVault: 4, maxMomentsPerSeal: 2 });
    expect(picks[0]?.mediaKind).toBe("seal");
    expect(picks[0]?.mediaUrl).toBe("/s1-studio.png");
    expect(picks.some((p) => p.mediaKind === "moment" && p.recordId === "m2")).toBe(true);
    expect(picks.some((p) => p.mediaKind === "moment" && p.recordId === "m1")).toBe(true);
    expect(picks.every((p) => p.mediaKind !== "face")).toBe(true);
  });

  it("falls back to recent moments when no Seal tips are marked", () => {
    const frames = [
      frame({
        stateId: "a",
        oooEventId: "a",
        label: "Move",
        index: 1,
        previewUrl: "/a.png",
        previewKind: "image",
      }),
      frame({
        stateId: "b",
        oooEventId: "b",
        label: "Scale",
        index: 2,
        previewUrl: "/b.png",
        previewKind: "image",
      }),
    ];
    const picks = pickVerseTripMedia(frames, { maxPerVault: 2 });
    expect(picks).toHaveLength(2);
    expect(picks[0]?.recordId).toBe("b");
    expect(picks.every((p) => p.mediaKind === "moment")).toBe(true);
  });

  it("skips frames without preview media", () => {
    const frames = [
      frame({ stateId: "empty", label: "Empty", index: 1, isSealTip: true }),
      frame({
        stateId: "ok",
        oooEventId: "ok",
        label: "Seal",
        index: 2,
        isSealTip: true,
        previewUrl: "/ok.png",
        previewKind: "image",
      }),
    ];
    const picks = pickVerseTripMedia(frames);
    expect(picks).toHaveLength(1);
    expect(picks[0]?.recordId).toBe("ok");
  });

  it("builds face fallback and stable post ids", () => {
    expect(verseFaceFallback({ coverUrl: null })).toBeNull();
    const face = verseFaceFallback({
      coverUrl: "/face.jpg",
      coverMediaKind: "image",
      updatedAt: "2026-09-06T01:00:00.000Z",
    });
    expect(face?.mediaKind).toBe("face");
    expect(versePostId("proj-1", face!)).toBe("proj-1:face:face");
  });
});
