import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("search pin open", () => {
  it("opens an image-first post sheet instead of jumping to the profile hash", () => {
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1SearchMasonry.tsx"), "utf8");
    const dock = readFileSync(join(process.cwd(), "components/feed/Ii1SearchFloatingDock.tsx"), "utf8");
    expect(src).toContain("Ii1PostSheet");
    expect(src).toContain("openPinPost");
    expect(src).toContain("postFromPin");
    expect(src).toContain("rankIi1PinsForSearch");
    expect(src).toContain("Profiles");
    expect(src).toContain("ii1-search__person--row");
    expect(src).toContain("ii1-search__stage");
    expect(src).not.toContain("Ii1ProcessViewer");
    expect(src).not.toContain("ii1PostProfileHref");
    // Pin tiles must open the sheet; profile navigate is person double-click.
    expect(src).toMatch(/onClick=\{\(\) => openPinPost\(pin\)\}/);
    expect(src).toContain("Ii1SearchFloatingDock");
    expect(src).toContain("postsToSearchMediaPins");
    expect(src).toContain("ii1-search__grid");
    expect(src).toContain("`/u/${encodeURIComponent(person.handle)}`");
    expect(src).toMatch(/onDoubleClick=\{\(\) => \{\s*window\.location\.assign\(`\/u\/\$\{encodeURIComponent\(person\.handle\)\}`\);/);
    // Scope tabs and placeholder live on the floating dock, not the masonry chrome.
    expect(dock).toContain("ii1-search-dock__tabs");
    expect(dock).toContain("Profiles");
    expect(dock).toContain("Search people, posts, and Lines");
  });
});
