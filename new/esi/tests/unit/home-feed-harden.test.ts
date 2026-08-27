import { describe, expect, it } from "vitest";
import { clampProcessStamps, showProcessMatrix, stampOptions } from "@/lib/morpho/post-formats";
import { momentToIi1Post, momentsToIi1Posts, processStampsToIi1 } from "@/lib/morpho/moment-to-ii1";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";

describe("home feed crash hardening", () => {
  it("clampProcessStamps tolerates null/undefined and missing options", () => {
    expect(clampProcessStamps(undefined)).toEqual([]);
    expect(clampProcessStamps(null)).toEqual([]);
    expect(
      stampOptions({
        id: "s0",
        face: { id: "f", url: "/x.png", mediaKind: "image" },
        // @ts-expect-error intentional bad shape
        options: undefined,
      }).length,
    ).toBe(1);
  });

  it("showProcessMatrix does not throw on missing options", () => {
    expect(
      showProcessMatrix([
        {
          id: "s0",
          face: { id: "f", url: "/x.png", mediaKind: "image" },
          // @ts-expect-error intentional bad shape
          options: undefined,
        },
      ]),
    ).toBe(true);
  });

  it("processStampsToIi1 skips malformed option rows", () => {
    const stamps = processStampsToIi1(
      "m1",
      [
        {
          id: "st0",
          label: "S0",
          faceMediaUrl: "/face.png",
          // @ts-expect-error intentional bad shape
          options: [null, { id: "o1", mediaUrl: "/t2.png", sortOrder: 1 }],
        },
      ],
      { url: "/cover.png", mediaKind: "image", label: "COMPLETE" },
    );
    expect(stamps.length).toBe(1);
    expect(stamps[0]?.face.url).toContain("face");
  });

  it("momentsToIi1Posts skips poison moments instead of throwing", () => {
    const good: PortfolioFeedMoment = {
      id: "good",
      kind: "media",
      visibility: "public",
      caption: "ok",
      createdAt: new Date().toISOString(),
      mediaUrl: "/ok.png",
      mediaKind: "photo",
      author: { handle: "ada", displayName: "Ada" },
    };
    const poison = {
      id: "poison",
      kind: "media",
      visibility: "public",
      caption: "bad",
      createdAt: new Date().toISOString(),
      mediaUrl: "/bad.png",
      get processStamps() {
        throw new Error("boom");
      },
      author: { handle: "bad", displayName: "Bad" },
    } as unknown as PortfolioFeedMoment;

    const posts = momentsToIi1Posts([poison, good]);
    expect(posts.map((p) => p.id)).toEqual(["good"]);
    expect(momentToIi1Post(poison)).toBeNull();
  });
});
