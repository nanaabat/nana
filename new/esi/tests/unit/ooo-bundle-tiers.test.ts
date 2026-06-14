import { describe, expect, it } from "vitest";
import {
  normalizeBundleTierCodename,
  OOO_BUNDLE_TIER_CODENAMES,
  OOO_BUNDLE_TIER_LABELS,
} from "@/lib/ooo/bundle-tiers";

describe("OOO bundle tier codenames", () => {
  it("does not include chronicle as a tier", () => {
    expect(OOO_BUNDLE_TIER_CODENAMES).not.toContain("chronicle");
    expect(OOO_BUNDLE_TIER_CODENAMES).toContain("arc");
  });

  it("maps legacy chronicle to arc", () => {
    expect(normalizeBundleTierCodename("chronicle")).toBe("arc");
    expect(normalizeBundleTierCodename("Chronicle")).toBe("arc");
  });

  it("labels arc for UI", () => {
    expect(OOO_BUNDLE_TIER_LABELS.arc).toBe("Arc");
  });

  it("falls back to moment for unknown values", () => {
    expect(normalizeBundleTierCodename("unknown")).toBe("moment");
    expect(normalizeBundleTierCodename("")).toBe("moment");
  });
});
