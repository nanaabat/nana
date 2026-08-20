import { describe, expect, it } from "vitest";
import { ii1SheetKeyFromFilename } from "@/lib/ii1/cad-sheet-key";
import { normalizeIi1Aspect } from "@/lib/morpho/post-formats";

describe("normalizeIi1Aspect", () => {
  it("maps square and tall aliases to square", () => {
    expect(normalizeIi1Aspect("square")).toBe("square");
    expect(normalizeIi1Aspect("portrait")).toBe("square");
    expect(normalizeIi1Aspect("story")).toBe("square");
    expect(normalizeIi1Aspect("")).toBe("square");
  });

  it("maps IMAX strip and landscape aliases to strip", () => {
    expect(normalizeIi1Aspect("strip")).toBe("strip");
    expect(normalizeIi1Aspect("landscape")).toBe("strip");
    expect(normalizeIi1Aspect("imax")).toBe("strip");
    expect(normalizeIi1Aspect("lens")).toBe("strip");
  });
});

describe("ii1SheetKeyFromFilename", () => {
  it("keeps the CAD filename as the sheet key", () => {
    expect(ii1SheetKeyFromFilename("C:\\\\work\\\\tower.3dm")).toBe("tower.3dm");
    expect(ii1SheetKeyFromFilename("site.dwg")).toBe("site.dwg");
  });
});
