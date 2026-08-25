import { describe, expect, it } from "vitest";
import {
  II1_ASPECT_OPTIONS,
  ii1AspectIsWide,
  ii1PostFrameLocked,
  normalizeIi1Aspect,
} from "@/lib/morpho/post-formats";

describe("II.I aspect frames", () => {
  it("maps legacy names and ratio strings to stored ids", () => {
    expect(normalizeIi1Aspect("4:5")).toBe("portrait");
    expect(normalizeIi1Aspect("portrait")).toBe("portrait");
    expect(normalizeIi1Aspect("1:1")).toBe("1:1");
    expect(normalizeIi1Aspect("square")).toBe("1:1");
    expect(normalizeIi1Aspect("16:9")).toBe("landscape");
    expect(normalizeIi1Aspect("9:16")).toBe("story");
    expect(normalizeIi1Aspect("1.43:1")).toBe("1.43:1");
    expect(normalizeIi1Aspect("1.90:1")).toBe("1.90:1");
    expect(normalizeIi1Aspect("2.39:1")).toBe("2.39:1");
    expect(normalizeIi1Aspect("2.35:1")).toBe("2.39:1");
  });

  it("exposes ratio-only chips including 1:1 and long landscape", () => {
    expect(II1_ASPECT_OPTIONS.map((o) => o.ratio)).toEqual([
      "4:5",
      "1:1",
      "9:16",
      "16:9",
      "1.43:1",
      "1.90:1",
      "2.39:1",
    ]);
    expect(ii1AspectIsWide("2.39:1")).toBe(true);
    expect(ii1AspectIsWide("1:1")).toBe(false);
  });

  it("locks Frame for + create and hugs Chronicle/vault posts", () => {
    expect(ii1PostFrameLocked({ frameLocked: true })).toBe(true);
    expect(ii1PostFrameLocked({ frameLocked: false, projectId: "vault-1" })).toBe(false);
    expect(ii1PostFrameLocked({ projectId: "vault-1" })).toBe(false);
    expect(ii1PostFrameLocked({})).toBe(true);
    expect(ii1PostFrameLocked({ projectId: undefined })).toBe(true);
  });
});
