import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("search cross cell sizing", () => {
  it("sizes square cells from width + aspect-ratio, not cyclic height %", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    const cellBlock = css.match(/(?<!grid-row )\s*\.ii1-search__cell\s*\{[^}]+\}/);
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

  it("pins Search phone shell to the viewport and keeps tabs fixed at bottom", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    const searchTabs = css.match(
      /\.ii1-app:has\(\.ii1-search\):not\(\.ii1-app--phone-preview\)\s+\.ii1-phone-tabs\s*\{[^}]+\}/,
    );
    expect(searchTabs?.[0]).toBeTruthy();
    expect(searchTabs![0]).toMatch(/position:\s*fixed\s*!important/);
    expect(searchTabs![0]).toMatch(/bottom:\s*0\s*!important/);
    expect(searchTabs![0]).not.toMatch(/position:\s*sticky/);
    expect(searchTabs![0]).not.toMatch(/position:\s*relative/);
    expect(searchTabs![0]).not.toMatch(/max-width:\s*100vw/);

    const lockedShell = css.match(
      /\.ii1-app:has\(\.ii1-search\):not\(\.ii1-app--phone-preview\)\s*\{[^}]+\}/,
    );
    expect(lockedShell?.[0]).toBeTruthy();
    expect(lockedShell![0]).toMatch(/position:\s*fixed/);
    expect(lockedShell![0]).toMatch(/inset:\s*0/);
    expect(lockedShell![0]).toMatch(/overflow:\s*hidden/);
  });

  it("sizes the search dock without 100vw (avoids WebKit document widen)", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    const dockBlock = css.match(/\/\* Mobile floating search dock[^*]*\*\/\s*\.ii1-search-dock\s*\{[^}]+\}/);
    expect(dockBlock?.[0]).toBeTruthy();
    expect(dockBlock![0]).not.toMatch(/100vw/);
  });

  it("uses a dense grid without cross-band scroll tracks", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    const src = readFileSync(join(process.cwd(), "components/feed/Ii1SearchMasonry.tsx"), "utf8");

    expect(src).toContain("ii1-search__grid");
    expect(src).toContain("buildDenseGridRows");
    expect(src).not.toContain("bindSearchCrossScroll");
    expect(src).not.toContain("BRANCH_PATTERN");

    const gridRow = css.match(/\.ii1-search__grid-row\s*\{[^}]+\}/);
    expect(gridRow?.[0]).toBeTruthy();
    expect(gridRow![0]).toMatch(/display:\s*flex/);

    const gridCell = css.match(/\.ii1-search__grid-row \.ii1-search__cell\s*\{[^}]+\}/);
    expect(gridCell?.[0]).toBeTruthy();
    expect(gridCell![0]).toMatch(/flex:\s*0\s*0\s*var\(--ii1-search-cell\)/);
  });
});
