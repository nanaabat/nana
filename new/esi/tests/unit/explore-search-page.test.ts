import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fetchExploreSearchFeed } from "@/lib/explore/search-feed-client";
import { isExploreSearchPath, shouldHardNavIi1PhoneTab } from "@/lib/nav/hard-navigate";

describe("Explore search page shell", () => {
  it("is a static RSC shell with no server data fetch", () => {
    const page = readFileSync(join(process.cwd(), "app/(ii1)/explore/search/page.tsx"), "utf8");
    expect(page).not.toMatch(/\basync\b/);
    expect(page).not.toContain("getCurrentUser");
  });

  it("loads via search feed API with error boundaries", () => {
    const client = readFileSync(join(process.cwd(), "components/explore/Ii1ExploreSearch.tsx"), "utf8");
    expect(client).toContain("useExploreSearchFeed");
    expect(client).toContain("Ii1ClientErrorBoundary");
    expect(client).not.toContain("/api/explore/feed");
  });
});

describe("fetchExploreSearchFeed", () => {
  it("never throws on network failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
      throw new Error("offline");
    }));
    expect((await fetchExploreSearchFeed()).ok).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe("Explore search hard navigation", () => {
  it("hard-navs to or from search tab", () => {
    expect(isExploreSearchPath("/explore/search")).toBe(true);
    expect(shouldHardNavIi1PhoneTab("/explore", "/explore/search")).toBe(true);
    expect(shouldHardNavIi1PhoneTab("/explore/search")).toBe(true);
  });
});

describe("Line floating dock drag", () => {
  it("arms drag gestures on the dock chrome with a movement threshold", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1LineFloatingDock.tsx"), "utf8");
    expect(src).toContain("useDockChromeGesture");
    expect(src).toContain("useDockDoubleTapAction");
    expect(src).toContain("double tap to compose");
  });
});

describe("Search floating dock expand", () => {
  it("requires double tap to expand on mobile draggable dock", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1SearchFloatingDock.tsx"), "utf8");
    expect(src).toContain("useDockDoubleTapAction");
    expect(src).toContain("double tap to expand");
    expect(src).toContain("postDragSuppressUntilMs");
  });
});
