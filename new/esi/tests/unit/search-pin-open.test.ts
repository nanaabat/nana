import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("search pin open", () => {
  it("opens an image-first post sheet instead of jumping to the profile hash", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1SearchMasonry.tsx"), "utf8");
    expect(src).toContain("Ii1PostSheet");
    expect(src).toContain("openPinPost");
    expect(src).toContain("postFromPin");
    expect(src).not.toContain("Ii1ProcessViewer");
    expect(src).not.toContain("ii1PostProfileHref");
    expect(src).not.toContain("window.location.assign");
  });
});
