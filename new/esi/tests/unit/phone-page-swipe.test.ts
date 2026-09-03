import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  adjacentPhonePagerTab,
  II1_PHONE_PAGER_TABS,
  phonePagerIndex,
} from "@/lib/nav/phone-tabs";
import { shouldBeginDockReposition } from "@/lib/ui/dock-gesture";
import {
  isPhonePageSwipeSkipPath,
  lockPhonePageSwipeAxis,
  pageSwipeConflictsWithDockDrag,
  isPhonePageSwipeEdgeStart,
  peekPageTranslateX,
  PHONE_PAGE_SWIPE_BLOCK_SELECTOR,
  PHONE_PAGE_SWIPE_EDGE_PX,
  PHONE_PAGE_SWIPE_SNAP_RATIO,
  rubberBandPageSwipeDx,
  shouldIgnorePhonePageSwipe,
  snapPhonePageDelta,
} from "@/lib/ui/phone-page-swipe";

describe("II.I phone pager order", () => {
  it("swipes Ladder, Profile, Line, Search, Chronicle and no extra tabs", () => {
    expect(II1_PHONE_PAGER_TABS.map((tab) => tab.id)).toEqual([
      "home",
      "profile",
      "messages",
      "search",
      "explore",
    ]);
    expect(II1_PHONE_PAGER_TABS.map((tab) => tab.label)).toEqual([
      "Ladder",
      "Profile",
      "Line",
      "Search",
      "Chronicle",
    ]);
    expect(phonePagerIndex("home")).toBe(0);
    expect(phonePagerIndex("explore")).toBe(4);
    expect(adjacentPhonePagerTab("home", -1)).toBeNull();
    expect(adjacentPhonePagerTab("home", 1)?.id).toBe("profile");
    expect(adjacentPhonePagerTab("messages", -1)?.id).toBe("profile");
    expect(adjacentPhonePagerTab("messages", 1)?.id).toBe("search");
    expect(adjacentPhonePagerTab("explore", 1)).toBeNull();
  });
});

describe("phone page swipe math", () => {
  it("locks to X only after horizontal lead, not vertical feed scroll", () => {
    expect(lockPhonePageSwipeAxis(2, 2)).toBeNull();
    expect(lockPhonePageSwipeAxis(24, 4)).toBe("x");
    expect(lockPhonePageSwipeAxis(4, 24)).toBe("y");
  });

  it("snaps past a width ratio or a flick, and stays put below both", () => {
    const width = 390;
    expect(
      snapPhonePageDelta({ dx: -40, dtMs: 400, width, index: 1, count: 5 }),
    ).toBe(0);
    expect(
      snapPhonePageDelta({
        dx: -(width * PHONE_PAGE_SWIPE_SNAP_RATIO),
        dtMs: 400,
        width,
        index: 1,
        count: 5,
      }),
    ).toBe(1);
    expect(
      snapPhonePageDelta({ dx: 120, dtMs: 400, width, index: 1, count: 5 }),
    ).toBe(-1);
    expect(
      snapPhonePageDelta({ dx: -80, dtMs: 80, width, index: 1, count: 5 }),
    ).toBe(1);
  });

  it("does not snap off the first or last page", () => {
    expect(
      snapPhonePageDelta({ dx: 200, dtMs: 80, width: 390, index: 0, count: 5 }),
    ).toBe(0);
    expect(
      snapPhonePageDelta({ dx: -200, dtMs: 80, width: 390, index: 4, count: 5 }),
    ).toBe(0);
  });

  it("rubber-bands at the ends and peeks one screen over", () => {
    expect(rubberBandPageSwipeDx(100, 0, 5)).toBeLessThan(100);
    expect(rubberBandPageSwipeDx(-100, 4, 5)).toBeGreaterThan(-100);
    expect(rubberBandPageSwipeDx(-80, 2, 5)).toBe(-80);
    expect(peekPageTranslateX(-40, 390, 1)).toBe(350);
    expect(peekPageTranslateX(40, 390, -1)).toBe(-350);
  });

  it("ignores two-finger contact, docks, create, and vertical-only pages", () => {
    expect(
      shouldIgnorePhonePageSwipe({
        pointerCount: 2,
        startedOnBlocked: false,
        immersiveOpen: false,
        skipRoute: false,
        pagerIndex: 0,
      }),
    ).toBe(true);
    expect(
      shouldIgnorePhonePageSwipe({
        pointerCount: 1,
        startedOnBlocked: true,
        immersiveOpen: false,
        skipRoute: false,
        pagerIndex: 0,
      }),
    ).toBe(true);
    expect(
      shouldIgnorePhonePageSwipe({
        pointerCount: 1,
        startedOnBlocked: false,
        immersiveOpen: false,
        skipRoute: false,
        pagerIndex: 0,
      }),
    ).toBe(false);
    expect(isPhonePageSwipeSkipPath("/explore/create")).toBe(true);
    expect(isPhonePageSwipeSkipPath("/explore/line")).toBe(false);
  });

  it("does not steal a page swipe when two-finger dock drag would start", () => {
    expect(shouldBeginDockReposition({ pointerType: "touch", activePointerCount: 1 })).toBe(
      false,
    );
    expect(pageSwipeConflictsWithDockDrag({ pointerType: "touch", pointerCount: 1 })).toBe(
      false,
    );
    expect(shouldBeginDockReposition({ pointerType: "touch", activePointerCount: 2 })).toBe(
      true,
    );
    expect(pageSwipeConflictsWithDockDrag({ pointerType: "touch", pointerCount: 2 })).toBe(
      true,
    );
    expect(PHONE_PAGE_SWIPE_BLOCK_SELECTOR).toContain(".ii1-line-dock");
    expect(PHONE_PAGE_SWIPE_BLOCK_SELECTOR).toContain(".ii1-search-dock");
    expect(PHONE_PAGE_SWIPE_BLOCK_SELECTOR).toContain(".ii1-phone-tabs");
    expect(PHONE_PAGE_SWIPE_BLOCK_SELECTOR).toContain(".ii1-msgs__log");
    expect(PHONE_PAGE_SWIPE_BLOCK_SELECTOR).toContain(".ii1-msgs__pane");
    expect(PHONE_PAGE_SWIPE_BLOCK_SELECTOR).toContain(".ii1-msgs--sheet");
    expect(PHONE_PAGE_SWIPE_BLOCK_SELECTOR).not.toMatch(/(^|,)\s*\.ii1-post__stage\s*(,|$)/);
    const swipeSrc = readFileSync(join(process.cwd(), "lib/ui/phone-page-swipe.ts"), "utf8");
    expect(swipeSrc).toContain(".ii1-post--lanes");
  });

  it("uses a Snapchat-style screen-edge zone so a carousel cannot trap you", () => {
    expect(isPhonePageSwipeEdgeStart(12, 390)).toBe(true);
    expect(isPhonePageSwipeEdgeStart(390 - PHONE_PAGE_SWIPE_EDGE_PX, 390)).toBe(true);
    expect(isPhonePageSwipeEdgeStart(195, 390)).toBe(false);
  });
});

describe("II.I phone tab shell pager", () => {
  it("finger-follows on touchmove and keeps bottom tabs outside the sliding stage", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1DesktopShell.tsx"), "utf8");
    const hook = readFileSync(join(process.cwd(), "hooks/usePhonePageSwipe.ts"), "utf8");
    expect(src).toContain("usePhonePageSwipe");
    expect(src).toContain("stageClassName");
    expect(src).toContain("ii1-phone-pager-peek");
    expect(src).toContain("II1_PHONE_PAGER_TABS");
    expect(src).not.toContain("PHONE_SWIPE_MIN_PX");
    expect(hook).toContain("ii1-phone-pager-stage");
    expect(hook).toContain("touchmove");
    expect(hook).toContain("preventDefault");
    expect(hook).toContain("pageSwipeConflictsWithDockDrag");
  });
});
