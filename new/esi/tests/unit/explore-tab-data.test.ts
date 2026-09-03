import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { scheduleExploreTabIdle } from "@/lib/ii1/explore-tab-data";

describe("explore tab room data", () => {
  it("shares one feed and profile fetch across Home, Line, Profile, and Chronicle", () => {
    const src = readFileSync(join(process.cwd(), "lib/ii1/explore-tab-data.ts"), "utf8");
    expect(src).toContain("let feedPromise");
    expect(src).toContain("let profilePromise");
    expect(src).toContain("prefetchExploreTabData");
    const panels = readFileSync(join(process.cwd(), "components/feed/Ii1PhoneTabPanels.tsx"), "utf8");
    expect(panels).toContain("loadExploreTabFeed");
    expect(panels).toContain("loadExploreTabProfile");
    expect(panels).toContain("loadExploreTabMoments");
    expect(panels).not.toContain('fetch("/api/explore/feed');
  });

  it("schedules idle work with a cancel handle", () => {
    const stop = scheduleExploreTabIdle(() => {});
    expect(typeof stop).toBe("function");
    stop();
  });
});
