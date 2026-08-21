import { describe, expect, it } from "vitest";
import { exploreItemsToChronicleMoments } from "@/lib/morpho/chronicle-reels";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";

function item(
  partial: Partial<ExploreFeedItem> & Pick<ExploreFeedItem, "id" | "caption">,
): ExploreFeedItem {
  return {
    kind: "media",
    visibility: "public",
    createdAt: partial.createdAt ?? "2026-07-30T12:00:00.000Z",
    author: partial.author ?? { handle: "a", displayName: "A" },
    ...partial,
  };
}

describe("chronicle reels inventory", () => {
  it("keeps one moment per project and drops posts without a vault", () => {
    const moments = exploreItemsToChronicleMoments([
      item({
        id: "m1",
        caption: "first",
        projectId: "p1",
        projectTitle: "Pavilion",
        mediaUrl: "https://example.com/a.jpg",
        createdAt: "2026-07-31T10:00:00.000Z",
        author: { handle: "nana", displayName: "Nana" },
      }),
      item({
        id: "m2",
        caption: "newer cover",
        projectId: "p1",
        projectTitle: "Pavilion",
        mediaUrl: "https://example.com/b.jpg",
        processStamps: [{ id: "s1", label: "A", sortOrder: 0, options: [] }],
        createdAt: "2026-07-31T12:00:00.000Z",
        author: { handle: "nana", displayName: "Nana" },
      }),
      item({
        id: "m3",
        caption: "no vault",
        createdAt: "2026-07-31T13:00:00.000Z",
      }),
      item({
        id: "m4",
        caption: "other vault",
        projectId: "p2",
        projectTitle: "Bridge",
        createdAt: "2026-07-31T11:00:00.000Z",
        author: { handle: "lily", displayName: "Lily" },
      }),
    ]);

    expect(moments.map((m) => m.projectId)).toEqual(["p1", "p2"]);
    expect(moments[0]?.id).toBe("m2");
    expect(moments[0]?.mediaUrl).toBe("https://example.com/b.jpg");
  });
});
