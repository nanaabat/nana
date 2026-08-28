import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { shouldHardNavIi1PhoneTab } from "@/lib/nav/hard-navigate";

describe("shouldHardNavIi1PhoneTab", () => {
  it("hard-navs /u routes and search", () => {
    expect(shouldHardNavIi1PhoneTab("/u/maya")).toBe(true);
    expect(shouldHardNavIi1PhoneTab("/explore/search")).toBe(true);
    expect(shouldHardNavIi1PhoneTab("/explore")).toBe(false);
  });
});

describe("II.I phone tab shell", () => {
  it("passes search target to hard-nav swipe check", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1DesktopShell.tsx"), "utf8");
    expect(src).toMatch(/shouldHardNavIi1PhoneTab\(pathname, next\.href\)/);
  });
});
