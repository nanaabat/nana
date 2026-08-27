import { describe, expect, it } from "vitest";
import {
  enrichProjectsWithVaultDisplayMedia,
  pickBestVaultLinkedMoment,
  resolveVaultDisplayMedia,
} from "@/lib/morpho/vault-display-media";
import type { ProfileMoment } from "@/types/profile";

describe("resolveVaultDisplayMedia", () => {
  it("prefers owner cover over linked moment", () => {
    const resolved = resolveVaultDisplayMedia({
      coverMediaUrl: "s3m:u1/vault-cover-p1/cover.jpg",
      coverMediaKind: "photo",
      linkedMoment: {
        id: "m1",
        mediaUrl: "s3m:u1/m1/face.jpg",
        mediaKind: "video",
      },
    });
    expect(resolved).toEqual({
      url: "s3m:u1/vault-cover-p1/cover.jpg",
      kind: "photo",
      source: "cover",
    });
  });

  it("falls back to process face then main media", () => {
    const fromProcess = resolveVaultDisplayMedia({
      linkedMoment: {
        id: "m1",
        mediaUrl: "s3m:u1/m1/main.jpg",
        mediaKind: "photo",
        processStamps: [
          {
            id: "s1",
            label: "T1",
            sortOrder: 0,
            faceMediaUrl: "s3m:u1/m1/face.jpg",
            faceMediaKind: "photo",
            options: [],
          },
        ],
      },
    });
    expect(fromProcess.source).toBe("moment");
    expect(fromProcess.url).toBe("s3m:u1/m1/face.jpg");
    expect(fromProcess.fromMomentId).toBe("m1");

    const fromMain = resolveVaultDisplayMedia({
      linkedMoment: {
        id: "m2",
        mediaUrl: "mm:u1/m2/shot.jpg",
        mediaKind: "photo",
      },
    });
    expect(fromMain).toMatchObject({
      url: "mm:u1/m2/shot.jpg",
      kind: "photo",
      source: "moment",
    });
  });

  it("returns none when there is no manual media", () => {
    expect(resolveVaultDisplayMedia({})).toEqual({ source: "none" });
    expect(resolveVaultDisplayMedia({ linkedMoment: { id: "m1" } })).toEqual({ source: "none" });
  });
});

describe("pickBestVaultLinkedMoment", () => {
  it("prefers video when scoring equal visual depth", () => {
    const best = pickBestVaultLinkedMoment([
      {
        id: "photo",
        mediaUrl: "s3m:a/photo.jpg",
        mediaKind: "photo",
        createdAt: "2026-08-01T00:00:00.000Z",
      },
      {
        id: "video",
        mediaUrl: "s3m:a/clip.mp4",
        mediaKind: "video",
        createdAt: "2026-07-01T00:00:00.000Z",
      },
    ]);
    expect(best?.id).toBe("video");
  });
});

describe("enrichProjectsWithVaultDisplayMedia", () => {
  it("attaches display fields per project from cover or moments", () => {
    const moments: ProfileMoment[] = [
      {
        id: "m1",
        kind: "media",
        visibility: "public",
        caption: "look",
        createdAt: "2026-08-01T00:00:00.000Z",
        projectId: "p1",
        mediaUrl: "s3m:u/m1.jpg",
        mediaKind: "photo",
      },
    ];
    const enriched = enrichProjectsWithVaultDisplayMedia(
      [
        {
          id: "p1",
          coverMediaUrl: null,
          coverMediaKind: null,
        },
        {
          id: "p2",
          coverMediaUrl: "s3m:u/cover.mp4",
          coverMediaKind: "video" as const,
        },
      ],
      moments,
    );
    expect(enriched[0]?.displayMediaSource).toBe("moment");
    expect(enriched[0]?.displayMediaUrl).toBe("s3m:u/m1.jpg");
    expect(enriched[1]?.displayMediaSource).toBe("cover");
    expect(enriched[1]?.displayMediaKind).toBe("video");
  });
});
