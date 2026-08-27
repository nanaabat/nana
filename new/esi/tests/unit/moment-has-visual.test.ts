import { describe, expect, it } from "vitest";
import { momentHasVisualContent } from "@/lib/morpho/moment-has-visual";
import { momentToIi1Post } from "@/lib/morpho/moment-to-ii1";
import type { PortfolioFeedMoment } from "@/lib/portfolio/explore-feed";

describe("momentHasVisualContent", () => {
  it("rejects caption-only moments", () => {
    expect(momentHasVisualContent({ mediaUrl: "", mediaSlides: [] })).toBe(false);
    expect(momentHasVisualContent({ mediaUrl: null, mediaSlides: null })).toBe(false);
  });

  it("accepts media url, slides, or process faces", () => {
    expect(momentHasVisualContent({ mediaUrl: "s3m:a/b/c.jpg" })).toBe(true);
    expect(momentHasVisualContent({ mediaSlides: [{ url: "mm:x/y.jpg" }] })).toBe(true);
    expect(
      momentHasVisualContent({
        processStamps: [
          {
            id: "1",
            label: "T1",
            sortOrder: 0,
            faceMediaUrl: "s3m:a/b.jpg",
            options: [],
          },
        ],
      }),
    ).toBe(true);
  });
});

describe("momentToIi1Post empty tiles", () => {
  it("returns null for black caption-only / vault placeholder moments", () => {
    const empty: PortfolioFeedMoment = {
      id: "m1",
      kind: "media",
      visibility: "public",
      caption: "trying",
      createdAt: "2026-08-01T00:00:00.000Z",
    };
    const vaultPlaceholder: PortfolioFeedMoment = {
      id: "public-project-p1",
      kind: "project",
      visibility: "public",
      caption: "Public vault timeline starting",
      createdAt: "2026-08-01T00:00:00.000Z",
      projectId: "p1",
      projectTitle: "Studio",
      stateCount: 0,
    };
    expect(momentToIi1Post(empty)).toBeNull();
    expect(momentToIi1Post(vaultPlaceholder)).toBeNull();
  });

  it("marks visual synthetic vault cards for the Posts grid", () => {
    const vault: PortfolioFeedMoment = {
      id: "public-project-p1",
      kind: "project",
      visibility: "public",
      caption: "Public vault",
      createdAt: "2026-08-01T00:00:00.000Z",
      projectId: "p1",
      projectTitle: "Studio",
      stateCount: 1,
      mediaUrl: "s3m:u/cover.jpg",
      mediaKind: "photo",
    };
    const post = momentToIi1Post(vault);
    expect(post).not.toBeNull();
    expect(post?.vaultCard).toBe(true);
    expect(post?.main.url).toContain("/api/moments/media");
  });
});
