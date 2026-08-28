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
  it("hard-navs phone tab taps instead of soft Link nav", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1DesktopShell.tsx"), "utf8");
    expect(src).toContain("onHardNavClick(tab.href, e)");
    expect(src).not.toMatch(/Soft Link nav on phone tabs/);
  });

  it("does not swipe-navigate when the touch starts on a floating dock", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1DesktopShell.tsx"), "utf8");
    expect(src).toContain(".ii1-line-dock, .ii1-search-dock");
  });

  it("uses conditional hard nav for swipe off /u routes", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1DesktopShell.tsx"), "utf8");
    expect(src).toContain("shouldHardNavIi1PhoneTab");
    expect(src).toMatch(/shouldHardNavIi1PhoneTab\(pathname\)[\s\S]*router\.push\(next\.href\)/);
  });
});
