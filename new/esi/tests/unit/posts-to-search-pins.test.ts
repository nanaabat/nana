import { describe, expect, it } from "vitest";

import {
  collectPostMediaSteps,
  postsToSearchMediaPins,
  searchPinPostId,
} from "@/lib/morpho/posts-to-search-pins";
import type { Ii1Post } from "@/lib/morpho/post-formats";

function makePost(overrides: Partial<Ii1Post> = {}): Ii1Post {
  return {
    id: "post-1",
    aspect: "portrait",
    mediaKind: "image",
    main: { id: "m0", url: "/a.png", mediaKind: "image" },
    process: [
      {
        id: "s1",
        face: { id: "f1", url: "/b.png", mediaKind: "image" },
        options: [
          { id: "o1", url: "/c.png", mediaKind: "image" },
          { id: "o2", url: "/d.png", mediaKind: "image" },
        ],
      },
    ],
    caption: "Test",
    createdAt: "2026-01-01T00:00:00.000Z",
    author: { handle: "maker", displayName: "Maker" },
    ...overrides,
  };
}

describe("postsToSearchMediaPins", () => {
  it("flattens main, slides, and process media into separate pins", () => {
    const post = makePost({
      slides: [{ id: "slide-1", url: "/slide.png", mediaKind: "image" }],
    });
    const pins = postsToSearchMediaPins([post]);
    expect(pins.length).toBe(5);
    expect(pins.map((p) => p.src)).toEqual(["/a.png", "/slide.png", "/b.png", "/c.png", "/d.png"]);
    expect(pins.every((p) => p.id.startsWith("post-1--m"))).toBe(true);
    expect(searchPinPostId(pins[2]!)).toBe("post-1");
  });

  it("caps media per post at 20", () => {
    const process = Array.from({ length: 25 }, (_, i) => ({
      id: `s${i}`,
      face: { id: `f${i}`, url: `/img-${i}.png`, mediaKind: "image" as const },
      options: [],
    }));
    const pins = postsToSearchMediaPins([makePost({ process, main: { id: "m0", url: "", mediaKind: "image" } })]);
    expect(pins.length).toBe(20);
  });

  it("falls back to cover pins when posts have no media", () => {
    const fallback = [
      {
        id: "pin-1",
        title: "Fallback",
        handle: "maker",
        src: "/fallback.png",
        aspect: "portrait" as const,
      },
    ];
    const pins = postsToSearchMediaPins(
      [makePost({ main: { id: "m0", url: "", mediaKind: "image" }, process: [] })],
      fallback,
    );
    expect(pins).toEqual(fallback);
  });
});

describe("collectPostMediaSteps", () => {
  it("dedupes identical urls within a post", () => {
    const steps = collectPostMediaSteps(
      makePost({
        main: { id: "m0", url: "/same.png", mediaKind: "image" },
        process: [
          {
            id: "s1",
            face: { id: "f1", url: "/same.png", mediaKind: "image" },
            options: [],
          },
        ],
      }),
    );
    expect(steps).toHaveLength(1);
    expect(steps[0]?.url).toBe("/same.png");
  });
});
