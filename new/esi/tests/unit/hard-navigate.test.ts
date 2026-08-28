import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { shouldHardNavIi1PhoneTab } from "@/lib/nav/hard-navigate";

describe("shouldHardNavIi1PhoneTab", () => {
  it("hard-navs phone tabs off public profile and vault /u routes", () => {
    expect(shouldHardNavIi1PhoneTab("/u/maya")).toBe(true);
    expect(shouldHardNavIi1PhoneTab("/u/maya/chinatown")).toBe(true);
    expect(shouldHardNavIi1PhoneTab("/u/maya/vaults/abc-123")).toBe(true);
  });

  it("keeps soft nav on Explore tabs", () => {
    expect(shouldHardNavIi1PhoneTab("/explore")).toBe(false);
    expect(shouldHardNavIi1PhoneTab("/explore/search")).toBe(false);
    expect(shouldHardNavIi1PhoneTab(null)).toBe(false);
  });
});

describe("II.I phone tab shell", () => {
  it("hard-navs phone tabs from /u/* when leaving for Explore", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1DesktopShell.tsx"), "utf8");
    expect(src).toContain("shouldHardNavIi1PhoneTab");
    expect(src).toMatch(/shouldHardNavIi1PhoneTab\(pathname\)[\s\S]*onHardNavClick\(tab\.href, e\)/);
  });
});
