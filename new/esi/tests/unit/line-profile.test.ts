import { describe, expect, it } from "vitest";
import { lineProfileHref, mainProfileHref, parseLineProfileHandle } from "@/lib/ii1/line-profile";

describe("line-profile", () => {
  it("builds Yours Line profile URLs (not II.I /u)", () => {
    expect(lineProfileHref("aba")).toBe("/explore/line?surface=yours&handle=aba");
    expect(lineProfileHref("@aba")).toBe("/explore/line?surface=yours&handle=aba");
    expect(lineProfileHref("")).toBe("/explore/line?surface=yours");
  });

  it("builds main ladder profile URLs", () => {
    expect(mainProfileHref("aba")).toBe("/u/aba");
    expect(mainProfileHref("")).toBe("/explore/profile");
  });

  it("parses handle query values", () => {
    expect(parseLineProfileHandle("@aba")).toBe("aba");
    expect(parseLineProfileHandle("  ")).toBe(null);
  });
});
