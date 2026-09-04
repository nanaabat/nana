import { describe, expect, it } from "vitest";
import { formatSoftCount, softRailCount } from "@/lib/social/ii1-engagement-rail";

describe("ii1-engagement-rail soft counts", () => {
  it("hides zeros and negatives", () => {
    expect(formatSoftCount(0)).toBeNull();
    expect(formatSoftCount(undefined)).toBeNull();
    expect(formatSoftCount(-1)).toBeNull();
  });

  it("keeps small numbers exact", () => {
    expect(formatSoftCount(1)).toBe("1");
    expect(formatSoftCount(999)).toBe("999");
  });

  it("abbreviates thousands and millions", () => {
    expect(formatSoftCount(1000)).toBe("1K");
    expect(formatSoftCount(1200)).toBe("1.2K");
    expect(formatSoftCount(15_400)).toBe("15K");
    expect(formatSoftCount(1_200_000)).toBe("1.2M");
  });

  it("shows positive counts even when hideCount is requested", () => {
    expect(softRailCount(42, { hideCount: true })).toBe("42");
    expect(softRailCount(42, { hideCount: false })).toBe("42");
    expect(softRailCount(0, { hideCount: true })).toBeNull();
  });
});
