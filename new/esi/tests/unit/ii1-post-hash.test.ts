import { describe, expect, it } from "vitest";
import { buildIi1PostHash, parseIi1PostHash } from "@/lib/social/ii1-post-hash";

describe("ii1-post-hash", () => {
  it("parses post id from hash", () => {
    expect(parseIi1PostHash("#ii1-post-abc-123")).toEqual({
      postId: "abc-123",
      openComments: false,
    });
  });

  it("parses comments flag", () => {
    expect(parseIi1PostHash("#ii1-post-abc-123:comments")).toEqual({
      postId: "abc-123",
      openComments: true,
    });
  });

  it("builds hash with optional comments", () => {
    expect(buildIi1PostHash("x")).toBe("ii1-post-x");
    expect(buildIi1PostHash("x", true)).toBe("ii1-post-x:comments");
  });
});
