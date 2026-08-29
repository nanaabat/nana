import { describe, expect, it } from "vitest";
import { selectLeanSearchCoverRows } from "@/lib/explore/search-lean-feed";
import { isInlineDataMediaUrl, isSearchGridCoverUrl } from "@/lib/media/moment-media-ref";

describe("search grid cover URLs", () => {
  it("rejects empty and payload data URIs", () => {
    expect(isInlineDataMediaUrl("data:image/jpeg;base64,")).toBe(true);
    expect(isInlineDataMediaUrl("data:image/jpeg;base64,/9j/4AAQ")).toBe(true);
    expect(isSearchGridCoverUrl("data:image/jpeg;base64,/9j/4AAQ")).toBe(false);
    expect(isSearchGridCoverUrl("")).toBe(false);
    expect(isSearchGridCoverUrl("about:blank")).toBe(false);
    expect(isSearchGridCoverUrl("s3m:user/post/cover.jpg")).toBe(true);
    expect(isSearchGridCoverUrl("/api/moments/media?path=s3m%3Ax")).toBe(true);
  });
});

describe("lean search cover window", () => {
  it("skips data URI rows and advances nextOffset past them", () => {
    const rows = [
      { id: "a", media_url: "data:image/jpeg;base64,/9j/aaaa" },
      { id: "b", media_url: "s3m:user/b.jpg" },
      { id: "c", media_url: "data:image/png;base64,xx" },
      { id: "d", media_url: "s3m:user/d.jpg" },
      { id: "e", media_url: "s3m:user/e.jpg" },
    ];
    const { page, hasMore, nextOffset } = selectLeanSearchCoverRows(rows, 2, 0, 8);
    expect(page.map((r) => r.id)).toEqual(["b", "d"]);
    expect(hasMore).toBe(true);
    expect(nextOffset).toBe(4);
  });
});
