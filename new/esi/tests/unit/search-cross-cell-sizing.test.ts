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

  it("uses the same document-scroll shell as Chronicle (no Search-only tab overrides)", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");

    // Search must share the Chronicle / Messages document-scroll group.
    const scrollShell = css.match(
      /\.ii1-app\[data-ii1-tab="search"\]:not\(\.ii1-app--phone-preview\),\s*\n\s*\.ii1-app\[data-ii1-tab="explore"\][^}]+\}/,
    );
    expect(scrollShell?.[0]).toBeTruthy();
    expect(scrollShell![0]).toMatch(/overflow-y:\s*visible/);
    expect(scrollShell![0]).not.toMatch(/position:\s*fixed/);
    expect(scrollShell![0]).not.toMatch(/inset:\s*0/);

    // No Search-specific phone-tabs block: inherits global Instagram overlay dock.
    expect(css).not.toMatch(
      /\.ii1-app:has\(\.ii1-search\):not\(\.ii1-app--phone-preview\)\s+\.ii1-phone-tabs\s*\{/,
    );

    const globalTabs = css.match(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-phone-tabs \{\s*display: grid;\s*position: fixed !important;[^}]+\}/,
    );
    expect(globalTabs?.[0]).toBeTruthy();
    expect(globalTabs![0]).toMatch(/position:\s*fixed\s*!important/);
    expect(globalTabs![0]).toMatch(/left:\s*50%/);
    expect(globalTabs![0]).not.toMatch(/is-compact/);
    expect(globalTabs![0]).not.toMatch(/scale\(var\(--esi-vault-dock-scale\)\)/);
  });

  it("locks Search scroll inside the shell for home-screen PWA only", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");

    const pwaShell = css.match(
      /html\.ii1-standalone \.ii1-app\[data-ii1-tab="search"\]:not\(\.ii1-app--phone-preview\)\s*\{[^}]+\}/,
    );
    expect(pwaShell?.[0]).toBeTruthy();
    expect(pwaShell![0]).toMatch(/overflow:\s*hidden/);
    expect(pwaShell![0]).toMatch(/max-height:\s*100dvh/);

    const pwaBody = css.match(
      /html\.ii1-standalone \.ii1-app\[data-ii1-tab="search"\]:not\(\.ii1-app--phone-preview\) \.ii1-app__body\s*\{[^}]+\}/,
    );
    expect(pwaBody?.[0]).toBeTruthy();
    expect(pwaBody![0]).toMatch(/overflow-y:\s*auto/);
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
