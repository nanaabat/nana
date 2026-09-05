import { describe, expect, it } from "vitest";
import { dmThreadPreviewLabel, parseDmPostShare } from "@/lib/social/dm-post-link";

describe("dm post share links", () => {
  it("parses caption plus permalink", () => {
    const body = "First sketch\nhttps://tryesi.com/m/post-abc";
    expect(parseDmPostShare(body)).toEqual({
      postId: "post-abc",
      caption: "First sketch",
      link: "https://tryesi.com/m/post-abc",
    });
  });

  it("parses link-only shares", () => {
    expect(parseDmPostShare("https://tryesi.com/m/demo-1")).toEqual({
      postId: "demo-1",
      caption: "",
      link: "https://tryesi.com/m/demo-1",
    });
  });

  it("labels inbox preview for shared posts", () => {
    expect(
      dmThreadPreviewLabel("hello\nhttps://tryesi.com/m/x"),
    ).toBe("Shared a process");
  });

  it("strips reply headers from inbox preview", () => {
    const body =
      "line-reply:abc\nline-reply-from:Josephpdonaher\nline-reply-snippet:getting this error\nThis has been fixed!";
    expect(dmThreadPreviewLabel(body)).toBe("This has been fixed!");
  });
});
