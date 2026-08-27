import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("search cross cell sizing", () => {
  it("sizes square cells from width + aspect-ratio, not cyclic height %", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    const cellBlock = css.match(/\.ii1-search__cell\s*\{[^}]+\}/);
    expect(cellBlock?.[0]).toBeTruthy();
    const block = cellBlock![0];

    // Width may use the % cell token; height must not (collapses when band height is indefinite).
    expect(block).toMatch(/width:\s*var\(--ii1-search-cell\)/);
    expect(block).toMatch(/aspect-ratio:\s*1\s*\/\s*1/);
    expect(block).not.toMatch(/height:\s*var\(--ii1-search-cell\)/);
    expect(block).not.toMatch(/min-height:\s*var\(--ii1-search-cell\)/);

    // Phone must not reintroduce 100vw cell sizing (document widen / unpinned tabs).
    expect(css).not.toMatch(
      /--ii1-search-cell:\s*calc\(\(100vw\s*-\s*2\s*\*\s*var\(--ii1-search-gutter\)\)\s*\/\s*3\)/,
    );
  });

  it("keeps phone bottom tabs fixed on Search (not sticky)", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    const searchTabs = css.match(
      /\.ii1-app:has\(\.ii1-search\):not\(\.ii1-app--phone-preview\)\s+\.ii1-phone-tabs\s*\{[^}]+\}/,
    );
    expect(searchTabs?.[0]).toBeTruthy();
    expect(searchTabs![0]).toMatch(/position:\s*fixed\s*!important/);
    expect(searchTabs![0]).not.toMatch(/position:\s*sticky/);
    expect(searchTabs![0]).not.toMatch(/max-width:\s*100vw/);
  });

  it("lets vertical page scroll coexist with horizontal row tracks", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1SearchMasonry.tsx"), "utf8");

    // Outer band is not the X scroller (avoids trapping vertical wheel/touch).
    const branchBand = css.match(/\.ii1-search__band--branch\s*\{[^}]+\}/);
    expect(branchBand?.[0]).toBeTruthy();
    expect(branchBand![0]).toMatch(/overflow:\s*visible/);
    expect(branchBand![0]).not.toMatch(/overflow-x:\s*auto/);
    expect(branchBand![0]).not.toMatch(/overflow-y:\s*hidden/);

    const track = css.match(/\.ii1-search__band-track\s*\{[^}]+\}/);
    expect(track?.[0]).toBeTruthy();
    expect(track![0]).toMatch(/overflow-x:\s*auto/);
    expect(track![0]).toMatch(/overflow-y:\s*clip/);
    expect(track![0]).toMatch(/touch-action:\s*pan-x pinch-zoom/);
    expect(track![0]).not.toMatch(/overflow-y:\s*hidden/);

    // Cross wrappers use clip (not hidden) so they are not Y scrollports.
    const world = css.match(/\.ii1-search--world-cross\s*\{[^}]+\}/);
    expect(world?.[0]).toBeTruthy();
    expect(world![0]).toMatch(/overflow-x:\s*clip/);
    expect(world![0]).toMatch(/overflow-y:\s*visible/);

    // clip on html+body computes overflow-y to clip and kills document scroll.
    expect(css).not.toMatch(/html:has\(\.ii1-app \.ii1-search\)\s*\{\s*overflow-x:\s*(hidden|clip)/);
    expect(css).not.toMatch(/body:has\(\.ii1-app \.ii1-search\)\s*\{\s*overflow-x:\s*(hidden|clip)/);

    // Phone home keeps a frame-height body scroller.
    expect(css).toMatch(/\.ii1-app:has\(\.ii1-search\):not\(\.ii1-app--phone-preview\)/);
    expect(css).toMatch(
      /\.ii1-app\.ii1-app--phone-preview:has\(\.ii1-search\)\s*\{[^}]*height:\s*100%/,
    );

    // Wheel/touch forwarder keeps Chromium vertical scroll alive over X tracks.
    expect(src).toContain("bindSearchCrossScroll");
    expect(src).toContain("ii1-search__band-track");
    expect(src).toContain('from "@/lib/ii1/search-cross-scroll"');
  });
});
