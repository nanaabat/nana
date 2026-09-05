import { describe, expect, it } from "vitest";
import { getIi1DemoPost, isIi1DemoPostId } from "@/lib/morpho/moment-to-ii1";
import {
  ii1PostOgTitle,
  isLikelyVideoMediaRef,
  pickOgStillRef,
  resolveOgImageFetchUrl,
} from "@/lib/social/ii1-post-og";

describe("II.I post OG preview", () => {
  it("titles the card as @handle on II.I", () => {
    expect(ii1PostOgTitle("ada")).toBe("@ada on II.I");
    expect(ii1PostOgTitle("@ada")).toBe("@ada on II.I");
    expect(ii1PostOgTitle("")).toBe("II.I");
  });

  it("resolves local demo share posts", () => {
    expect(isIi1DemoPostId("ii1-demo-portfolio-pdf")).toBe(true);
    expect(getIi1DemoPost("ii1-demo-portfolio-pdf")?.id).toBe("ii1-demo-portfolio-pdf");
    expect(getIi1DemoPost("missing")).toBeNull();
  });

  it("skips video covers so X gets a still or the branded card", () => {
    expect(isLikelyVideoMediaRef("https://cdn.example/clip.mp4")).toBe(true);
    expect(isLikelyVideoMediaRef("s3m:user/m1/still.jpg")).toBe(false);
    expect(
      pickOgStillRef({
        mediaUrl: "https://cdn.example/clip.mp4",
        processStamps: [
          { faceMediaUrl: "https://cdn.example/frame.jpg", options: [] },
        ],
      }),
    ).toBe("https://cdn.example/frame.jpg");
  });

  it("honors stamp and still selectors for still-accurate cards", () => {
    expect(
      pickOgStillRef(
        {
          mediaUrl: "https://cdn.example/cover.jpg",
          mediaSlides: [
            { url: "https://cdn.example/s0.jpg" },
            { url: "https://cdn.example/s1.jpg" },
          ],
          processStamps: [
            { id: "a", faceMediaUrl: "https://cdn.example/a.jpg", options: [] },
            { id: "b", faceMediaUrl: "https://cdn.example/b.jpg", options: [] },
          ],
        },
        { stampId: "b", view: "process" },
      ),
    ).toBe("https://cdn.example/b.jpg");
    expect(
      pickOgStillRef(
        {
          mediaUrl: "https://cdn.example/cover.jpg",
          mediaSlides: [
            { url: "https://cdn.example/s0.jpg" },
            { url: "https://cdn.example/s1.jpg" },
          ],
          processStamps: [],
        },
        { stillIndex: 1, view: "playstrip" },
      ),
    ).toBe("https://cdn.example/s1.jpg");
  });

  it("resolves relative media paths to absolute fetch URLs for OG raster", async () => {
    const prev = process.env.NEXT_PUBLIC_APP_URL;
    process.env.NEXT_PUBLIC_APP_URL = "https://tryesi.com";
    try {
      await expect(resolveOgImageFetchUrl("/api/moments/media?path=mm%3Au1%2Fm1.jpg")).resolves.toBe(
        "https://tryesi.com/api/moments/media?path=mm%3Au1%2Fm1.jpg",
      );
      await expect(resolveOgImageFetchUrl("https://cdn.example/avatar.jpg")).resolves.toBe(
        "https://cdn.example/avatar.jpg",
      );
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
      else process.env.NEXT_PUBLIC_APP_URL = prev;
    }
  });
});
