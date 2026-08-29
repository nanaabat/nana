import { describe, expect, it } from "vitest";
import type { Ii1ShippedLine } from "@/lib/db/ii1-lines";
import { flattenExploreItemsToSearchTiles, flattenLinesToSearchTiles, searchTileFromLine, searchTileFromPin } from "@/lib/explore/search-flatten";
import type { Ii1Pin } from "@/lib/morpho/ii1-pins";
import type { Ii1Post } from "@/lib/morpho/post-formats";
import { postsToSearchMediaPins, SEARCH_MAX_MEDIA_PER_POST } from "@/lib/morpho/posts-to-search-pins";

function makeLine(id: string, body: string, rootLineId: string | null = null): Ii1ShippedLine {
  return {
    id,
    userId: "u1",
    body,
    expiryMode: "until_archived",
    expiresAt: null,
    archivedAt: null,
    visibility: "public",
    replyToLineId: rootLineId,
    rootLineId,
    forkFromLineId: null,
    quoteToLineId: null,
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    active: true,
    authorHandle: "maker",
    authorDisplayName: "Maker",
  };
}

describe("search flatten", () => {
  it("maps pins to tiles with parent post ids", () => {
    const pin: Ii1Pin = { id: "post-1--m2", title: "Process", handle: "maker", src: "/b.png", aspect: "portrait" };
    expect(searchTileFromPin(pin).postId).toBe("post-1");
  });

  it("flattens each Line in a thread to its own tile", () => {
    const root = makeLine("root", "start");
    const replies = Array.from({ length: 39 }, (_, i) => makeLine(`r${i}`, `reply ${i}`, "root"));
    const { tiles } = flattenLinesToSearchTiles([root, ...replies]);
    expect(tiles).toHaveLength(40);
    expect(new Set(tiles.map((t) => t.id)).size).toBe(40);
    expect(tiles.every((t) => t.kind === "line")).toBe(true);
  });

  it("keeps a unique tile id per Line", () => {
    expect(searchTileFromLine(makeLine("a", "one")).id).toBe("line:a");
  });

  it("expands each media item on a post into its own search pin", () => {
    const slides = Array.from({ length: 39 }, (_, i) => ({
      id: `s${i}`,
      url: `https://cdn.example/img-${i}.png`,
      mediaKind: "image" as const,
    }));
    const post = {
      id: "post-40",
      caption: "thread of stills",
      aspect: "portrait",
      author: { handle: "maker" },
      main: { id: "main", url: "https://cdn.example/main.png", mediaKind: "image" },
      slides,
    } as unknown as Ii1Post;
    const pins = postsToSearchMediaPins([post], [], SEARCH_MAX_MEDIA_PER_POST);
    expect(pins).toHaveLength(40);
    expect(new Set(pins.map((p) => p.id)).size).toBe(40);
  });

  it("flattens production-shaped explore rows with string stamp options", () => {
    const item = {
      id: "99230944-a971-4eeb-9e2c-2519dca9cbec",
      mediaUrl: "s3m:user/post/cover.jpg",
      mediaKind: "photo",
      aspect: "1.43:1",
      caption: "",
      createdAt: "2026-08-27T01:36:14.525+00:00",
      processStamps: [
        {
          id: "stamp-1",
          label: "STEP",
          sortOrder: 0,
          faceMediaUrl: "s3m:user/post/step0.jpg",
          faceMediaKind: "photo",
          options: " ",
        },
      ],
      author: { handle: "maker", displayName: "Maker" },
    };
    const { pins } = flattenExploreItemsToSearchTiles([item as never]);
    expect(pins.length).toBeGreaterThan(0);
    expect(pins[0]?.handle).toBe("maker");
  });

  it("drops inline data URI covers from the search grid payload", () => {
    const { pins, posts } = flattenExploreItemsToSearchTiles([
      {
        id: "blob",
        mediaUrl: "data:image/jpeg;base64,/9j/4AAQ",
        mediaKind: "photo",
        caption: "",
        createdAt: "2026-08-27T01:36:14.525+00:00",
        author: { handle: "maker", displayName: "Maker" },
      } as never,
      {
        id: "ok",
        mediaUrl: "s3m:user/post/cover.jpg",
        mediaKind: "photo",
        caption: "",
        createdAt: "2026-08-27T01:36:14.525+00:00",
        author: { handle: "maker", displayName: "Maker" },
      } as never,
    ]);
    expect(pins.every((p) => !p.src.startsWith("data:"))).toBe(true);
    expect(posts.every((p) => !String(p.main?.url ?? "").startsWith("data:"))).toBe(true);
    expect(pins.some((p) => p.id.includes("ok") || p.src.includes("cover.jpg") || p.src.includes("s3m") || p.src.includes("/api/moments/media"))).toBe(true);
  });
});
