import { describe, expect, it } from "vitest";
import {
  buildVerseTripCard,
  diversifyVaultsByOwner,
  normalizeVerseMediaUrl,
  pickVerseTripMedia,
  verseCardId,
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

    const card = buildVerseTripCard(picks, null);
    expect(card?.primary.mediaKind).toBe("seal");
    expect(card?.sides.every((s) => s.mediaKind === "moment" || s.mediaKind === "seal")).toBe(true);
    expect(card?.sides.some((s) => s.recordId === "m2")).toBe(true);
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
    expect(verseCardId("proj-1", face!)).toBe("proj-1:card:proj-1:face:face");
    expect(buildVerseTripCard([], face)?.primary.mediaKind).toBe("face");
    expect(buildVerseTripCard([], face)?.sides).toEqual([]);
  });

  it("keeps trip media as sides when face exists", () => {
    const seal = {
      mediaKind: "seal" as const,
      mediaUrl: "/s.png",
      mediaMediaKind: "image" as const,
      recordId: "s1",
      stateId: "s1",
      createdAt: "2026-09-06T12:00:00.000Z",
      label: "Seal",
    };
    const moment = {
      mediaKind: "moment" as const,
      mediaUrl: "/m.png",
      mediaMediaKind: "image" as const,
      recordId: "m1",
      stateId: "m1",
      createdAt: "2026-09-06T11:00:00.000Z",
      label: "Moment",
    };
    const face = verseFaceFallback({ coverUrl: "/face.jpg" });
    const card = buildVerseTripCard([seal, moment], face);
    expect(card?.primary).toEqual(face);
    expect(card?.sides).toEqual([seal, moment]);
  });

  it("normalizes absolute API stills and drops signed storage URLs", () => {
    expect(normalizeVerseMediaUrl("https://tryesi.com/api/projects/abc/viewcard/preview")).toBe(
      "/api/projects/abc/viewcard/preview",
    );
    expect(
      normalizeVerseMediaUrl(
        "https://storage.example/object/sign/state-files/x.png?token=deadbeef",
      ),
    ).toBeNull();
    expect(normalizeVerseMediaUrl("s3m:user/vault-trace/x.png")).toContain("/api/moments/media");

    const mixed = diversifyVaultsByOwner(
      [
        { id: "1", owner_id: "a" },
        { id: "2", owner_id: "a" },
        { id: "3", owner_id: "a" },
        { id: "4", owner_id: "b" },
        { id: "5", owner_id: "c" },
        { id: "6", owner_id: "a" },
      ],
      5,
      2,
    );
    expect(mixed.map((r) => r.id)).toEqual(["1", "2", "4", "5", "3"]);
  });
});

