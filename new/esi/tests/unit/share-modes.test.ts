import { describe, expect, it } from "vitest";
import {
  availableShareModes,
  buildModeShareText,
  buildShareUrl,
  parseShareViewParam,
} from "@/lib/social/share-modes";

describe("share modes", () => {
  it("builds mode-specific URLs", () => {
    const origin = "https://tryesi.com";
    expect(
      buildShareUrl({ origin, postId: "abc", handle: "nana", mode: "post" }),
    ).toBe("https://tryesi.com/m/abc");
    expect(
      buildShareUrl({ origin: "https://m7k9n2.tryesi.com", postId: "abc", handle: "nana", mode: "post" }),
    ).toBe("https://tryesi.com/m/abc");
    expect(
      buildShareUrl({ origin, postId: "abc", handle: "nana", mode: "playstrip" }),
    ).toBe("https://tryesi.com/m/abc?view=playstrip");
    expect(
      buildShareUrl({
        origin,
        postId: "abc",
        handle: "nana",
        mode: "vault",
        projectId: "proj-1",
      }),
    ).toBe("https://tryesi.com/projects/proj-1");
    expect(
      buildShareUrl({
        origin,
        postId: "abc",
        handle: "nana",
        mode: "chronicle",
        projectId: "proj-1",
      }),
    ).toBe("https://tryesi.com/projects/proj-1#chronicle");
  });

  it("filters modes by post capabilities", () => {
    const basic = availableShareModes({ slideCount: 1, hasProcess: false });
    expect(basic.map((m) => m.mode)).toEqual(["post"]);

    const rich = availableShareModes({
      slideCount: 3,
      hasProcess: true,
      projectId: "p1",
    });
    expect(rich.map((m) => m.mode)).toEqual([
      "post",
      "playstrip",
      "process",
      "vault",
      "chronicle",
    ]);
  });

  it("includes II.I branding in share text", () => {
    const text = buildModeShareText({
      origin: "https://tryesi.com",
      postId: "abc",
      handle: "nana",
      mode: "process",
      caption: "Studio study",
    });
    expect(text).toContain("II.I");
    expect(text).toContain("Process board");
    expect(text).toContain("view=process");
  });

  it("parses view query param", () => {
    expect(parseShareViewParam("playstrip")).toBe("playstrip");
    expect(parseShareViewParam("process")).toBe("process");
    expect(parseShareViewParam(null)).toBe("post");
  });
});
