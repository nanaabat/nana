import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("Explore search page", () => {
  it("loads the grid client-side via Ii1ExploreSearch", () => {
    const page = readFileSync(
      join(process.cwd(), "app/(ii1)/explore/search/page.tsx"),
      "utf8",
    );
    const client = readFileSync(
      join(process.cwd(), "components/explore/Ii1ExploreSearch.tsx"),
      "utf8",
    );

    expect(page).toContain("Ii1ExploreSearch");
    expect(page).not.toContain("listExploreFeedItems");
    expect(client).toContain("/api/explore/feed?limit=48");
    expect(client).toContain("Ii1SearchMasonry");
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
