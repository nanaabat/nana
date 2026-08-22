import { describe, expect, it } from "vitest";
import { getIi1DemoPost, isIi1DemoPostId } from "@/lib/morpho/moment-to-ii1";
import { ii1PostOgTitle, isLikelyVideoMediaRef, pickOgStillRef } from "@/lib/social/ii1-post-og";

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
});
