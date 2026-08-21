import { describe, expect, it } from "vitest";
import { exploreFeedScore, rankExploreFeedItems } from "@/lib/social/explore-feed-rank";
import { rankSimilarPosts } from "@/lib/social/similar-posts";
import type { ExploreFeedItem } from "@/lib/portfolio/explore-feed";

function item(partial: Partial<ExploreFeedItem> & Pick<ExploreFeedItem, "id" | "caption">): ExploreFeedItem {
  return {
    kind: "media",
    visibility: "public",
    createdAt: partial.createdAt ?? "2026-07-30T12:00:00.000Z",
    author: partial.author ?? { handle: "a", displayName: "A" },
    ...partial,
  };
}

describe("explore feed rank", () => {
  it("prefers fresher engaged process posts", () => {
    const freshProcess = item({
      id: "1",
      caption: "fresh process",
      createdAt: "2026-07-31T12:00:00.000Z",
      likes: 4,
      comments: 2,
      processStamps: [{ id: "s1", label: "A", sortOrder: 0, options: [] }],
      mediaUrl: "data:image/png;base64,aa",
    });
    const oldQuiet = item({
      id: "2",
      caption: "old",
      createdAt: "2026-06-01T12:00:00.000Z",
      likes: 0,
    });
    const ranked = rankExploreFeedItems([oldQuiet, freshProcess]);
    expect(ranked[0]?.id).toBe("1");
    expect(exploreFeedScore(freshProcess, "none")).toBeGreaterThan(exploreFeedScore(oldQuiet, "none"));
  });

  it("puts the viewer's brand-new post above a hot older card", () => {
    const now = Date.parse("2026-07-31T18:00:00.000Z");
    const mine = item({
      id: "mine",
      caption: "just posted",
      createdAt: "2026-07-31T17:55:00.000Z",
      author: { handle: "me", displayName: "Me", userId: "u-me" },
      mediaUrl: "data:image/png;base64,aa",
    });
    const lily = item({
      id: "lily",
      caption: "hot process",
      createdAt: "2026-07-31T17:50:00.000Z",
      author: { handle: "lily", displayName: "Lily", userId: "u-lily" },
      likes: 120,
      comments: 40,
      saves: 30,
      processStamps: [
        { id: "s1", label: "A", sortOrder: 0, options: [] },
        { id: "s2", label: "B", sortOrder: 1, options: [] },
      ],
      processContinued: true,
      mediaUrl: "data:image/png;base64,bb",
      viewerFollowing: true,
    });
    const taste = { viewerUserId: "u-me" };
    const ranked = rankExploreFeedItems([lily, mine], null, now, { taste });
    expect(ranked[0]?.id).toBe("mine");
    expect(exploreFeedScore(mine, "none", now, 0, taste)).toBeGreaterThan(
      exploreFeedScore(lily, "none", now, 0, taste),
    );
  });

  it("demotes a already-seen card under a fresh unseen one", () => {
    const now = Date.parse("2026-07-31T18:00:00.000Z");
    const seen = item({
      id: "seen",
      caption: "already watched",
      createdAt: "2026-07-31T16:00:00.000Z",
      likes: 40,
      mediaUrl: "data:image/png;base64,aa",
    });
    const fresh = item({
      id: "fresh",
      caption: "new to you",
      createdAt: "2026-07-31T15:00:00.000Z",
      likes: 2,
      mediaUrl: "data:image/png;base64,bb",
    });
    const taste = { seenMomentIds: new Set(["seen"]) };
    const ranked = rankExploreFeedItems([seen, fresh], null, now, { taste });
    expect(ranked[0]?.id).toBe("fresh");
  });
});

describe("similar posts", () => {
  it("ranks same-author process posts above unrelated quiet posts", () => {
    const seed = item({
      id: "seed",
      caption: "pavilion sketch build",
      author: { handle: "nana", displayName: "Nana" },
      processStamps: [{ id: "s1", label: "SKETCH", sortOrder: 0, options: [] }],
      projectId: "p1",
    });
    const sameAuthor = item({
      id: "same",
      caption: "pavilion complete build",
      author: { handle: "nana", displayName: "Nana" },
      processStamps: [{ id: "s2", label: "BUILD", sortOrder: 0, options: [] }],
      projectId: "p1",
    });
    const other = item({
      id: "other",
      caption: "cats and coffee",
      author: { handle: "other", displayName: "Other" },
    });
    const ranked = rankSimilarPosts(seed, [other, sameAuthor, seed], 5);
    expect(ranked.map((r) => r.id)).toEqual(["same", "other"]);
  });
});
