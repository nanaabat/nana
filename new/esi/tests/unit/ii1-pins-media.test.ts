import { describe, expect, it } from "vitest";
import { exploreItemsToPins, pinToIi1Post } from "@/lib/morpho/ii1-pins";

describe("ii1 pins media resolution", () => {
  it("routes s3m cover and avatar refs through the media proxy", () => {
    const pins = exploreItemsToPins([
      {
        id: "m1",
        mediaUrl: "s3m:user-2/pending-a/cover.jpg",
        mediaKind: "photo",
        caption: "Hello",
        createdAt: "2026-01-01T00:00:00.000Z",
        author: {
          handle: "lily",
          displayName: "Lily",
          avatarUrl: "s3m:user-2/pending-av/avatar.jpg",
        },
      },
    ]);
    expect(pins).toHaveLength(1);
    expect(pins[0]!.src).toBe("/api/moments/media?path=s3m%3Auser-2%2Fpending-a%2Fcover.jpg");
    expect(pins[0]!.avatarUrl).toBe(
      "/api/moments/media?path=s3m%3Auser-2%2Fpending-av%2Favatar.jpg",
    );
  });

  it("resolves pin open model the same way", () => {
    const post = pinToIi1Post({
      id: "m1",
      title: "Hello",
      handle: "lily",
      src: "s3m:user-2/pending-a/cover.jpg",
      aspect: "portrait",
      avatarUrl: "s3m:user-2/pending-av/avatar.jpg",
    });
    expect(post.main.url).toContain("/api/moments/media?path=");
    expect(post.author?.avatarUrl).toContain("/api/moments/media?path=");
  });
});
