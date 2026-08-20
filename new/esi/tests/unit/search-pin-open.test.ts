import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("search pin open", () => {
  it("opens the process viewer instead of jumping to the profile post hash", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1SearchMasonry.tsx"), "utf8");
    expect(src).toContain("Ii1ProcessViewer");
    expect(src).toContain("openPinProcess");
    expect(src).toContain("seedPost");
    expect(src).not.toContain("ii1PostProfileHref");
    expect(src).not.toContain("window.location.assign");
  });
});
