import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fetchExploreSearchFeed } from "@/lib/explore/search-feed-client";
import { shouldHardNavIi1PhoneTab } from "@/lib/nav/hard-navigate";

describe("Explore search page shell", () => {
  it("has no server data fetch on the route", () => {
    const page = readFileSync(join(process.cwd(), "app/(ii1)/explore/search/page.tsx"), "utf8");
    expect(page).not.toMatch(/\basync\b/);
    expect(page).not.toContain("getCurrentUser");
  });

  it("uses client bootstrap, a single masonry mount, and an error boundary", () => {
    const client = readFileSync(join(process.cwd(), "components/explore/Ii1ExploreSearch.tsx"), "utf8");
    expect(client).toContain("useExploreSearchFeed");
    expect(client).toContain("Ii1ClientErrorBoundary");
    expect(client).toContain("Ii1SearchMasonry");
    expect(client).toContain("bootLoading");
    expect(client).toContain("feedError");
    expect(client).not.toContain("Search is unavailable");
    expect(client.match(/<Ii1SearchMasonry/g)?.length).toBe(2);
  });

  it("keeps the first feed page inside the Hobby serverless budget", () => {
    const hook = readFileSync(join(process.cwd(), "hooks/useExploreSearchFeed.ts"), "utf8");
    const route = readFileSync(join(process.cwd(), "app/api/explore/search/feed/route.ts"), "utf8");
    expect(hook).toMatch(/PAGE_SIZE = 8/);
    expect(route).toContain("listLeanSearchExploreItems");
    expect(route).not.toContain("listExploreFeedItems");
    expect(route).not.toContain("items: pageItems");
    expect(route).toContain("nextOffset");
  });
});

describe("fetchExploreSearchFeed", () => {
  it("never throws on network failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    expect((await fetchExploreSearchFeed()).ok).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe("Explore search hard navigation", () => {
  it("soft-navs Search as a pager root; hard-navs nested Search only", () => {
    expect(shouldHardNavIi1PhoneTab("/explore", "/explore/search")).toBe(false);
    expect(shouldHardNavIi1PhoneTab("/explore/search", "/explore/discover")).toBe(false);
    expect(shouldHardNavIi1PhoneTab("/explore/search/foo")).toBe(true);
  });
});

describe("Line floating dock drag", () => {
  it("moves with two-finger pinch and keeps single-tap actions", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1LineFloatingDock.tsx"), "utf8");
    const hook = readFileSync(join(process.cwd(), "hooks/useDraggableDock.ts"), "utf8");
    expect(src).toContain("useDockChromeGesture");
    expect(src).toContain("useDockDoubleTapAction");
    expect(src).toContain("double tap to drop");
    expect(src).toContain("repositionPointerHandlers");
    expect(hook).toContain("shouldBeginDockReposition");
    expect(hook).toContain("shouldStartDockRepositionImmediately");
  });
});

describe("Line polish: scrubber, tip scope, Yours pin", () => {
  it("ships Worlds Pills as flat text chips without Time Machine eras", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1LineWorldsFeed.tsx"), "utf8");
    expect(src).toContain("listWorldsPills");
    expect(src).toContain("ii1-line-worlds__pill");
    expect(src).not.toContain("ii1-line-worlds__scrubber");
    expect(src).not.toContain("Time Machine");
    expect(src).not.toContain("freezeWorldsMachineBuckets");
  });

  it("ships Ladder Following tip + soft merge near top", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1PublicLinesFeed.tsx"), "utf8");
    expect(src).toContain("Following");
    expect(src).toContain("shouldSoftMergeLadderTip");
    expect(src).toContain("scope=friends&since=");
  });

  it("ships Yours pin on ladder rungs", () => {
    const feed = readFileSync(join(process.cwd(), "components/feed/Ii1PublicLinesFeed.tsx"), "utf8");
    const card = readFileSync(join(process.cwd(), "components/feed/Ii1LineCard.tsx"), "utf8");
    expect(feed).toContain("sortLinesWithYoursPin");
    expect(feed).toContain("onPin");
    expect(card).toContain("Unpin");
  });
});


describe("Search floating dock expand", () => {
  it("requires double tap to expand on mobile and does not one-finger drag", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1SearchFloatingDock.tsx"), "utf8");
    expect(src).toContain("useDockDoubleTapAction");
    expect(src).toContain("double tap to expand");
    expect(src).toContain("useDockChromeGesture");
    expect(src).toContain("onClick={tryExpand}");
    expect(src).not.toContain("onDragHandleDown");
    expect(src).toContain("expanded");
    expect(src).toContain("preventScroll: true");
  });

  it("keeps the search masonry grid after dock expand", () => {
    const masonry = readFileSync(join(process.cwd(), "components/feed/Ii1SearchMasonry.tsx"), "utf8");
    expect(masonry).toContain("ii1-search__grid");
    expect(masonry).toContain("Ii1SearchFloatingDock");
    expect(masonry).toContain("showFloatingDock");
    expect(masonry).toContain("bootLoading");
    expect(masonry).toContain("ii1-search__tile--skeleton");
    expect(masonry).toContain("feedError");
  });
});
