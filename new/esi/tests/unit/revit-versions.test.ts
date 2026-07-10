import { describe, expect, it } from "vitest";
import {
  parseRevitVersionParam,
  revitPluginFallbackChain,
  SUPPORTED_REVIT_VERSIONS,
} from "@/lib/revit/revit-versions";

describe("revit-versions", () => {
  it("accepts 2024 through 2027", () => {
    expect(SUPPORTED_REVIT_VERSIONS).toEqual(["2024", "2025", "2026", "2027"]);
    for (const year of SUPPORTED_REVIT_VERSIONS) {
      expect(parseRevitVersionParam(year)).toBe(year);
    }
    expect(parseRevitVersionParam("2023")).toBeNull();
    expect(parseRevitVersionParam(null)).toBeNull();
  });

  it("falls back within the same runtime lane only", () => {
    expect(revitPluginFallbackChain("2024")).toEqual(["2024"]);
    expect(revitPluginFallbackChain("2027")).toEqual(["2027"]);
    expect(revitPluginFallbackChain("2026")).toEqual(["2026", "2025"]);
    expect(revitPluginFallbackChain("2025")).toEqual(["2025"]);
  });
});
