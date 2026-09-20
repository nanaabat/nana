import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

describe("II.I phone Mine Posts bento grid", () => {
  it("uses mixed cell spans on phone, not a uniform 3-up square grid", () => {
    const css = read("app/ii1-feed.css");
    const phone = css.match(
      /@media \(max-width: 820px\) \{[\s\S]*?\.ii1-profile--tight \.ii1-post-grid\.ii1-post-grid--bento \{[\s\S]*?\n  \}/,
    );
    expect(phone?.[0]).toBeTruthy();
    expect(phone![0]).toContain("grid-auto-flow: dense");
    expect(phone![0]).toContain("background: transparent");
    expect(phone![0]).toContain("--ii1-post-bento-gutter: 2px");
    expect(phone![0]).not.toMatch(/aspect-ratio:\s*1\s*;/);

    expect(css).toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-post-grid--bento \.ii1-post-grid__cell:nth-child\(10n \+ 1\)[\s\S]*?grid-column:\s*span 2[\s\S]*?grid-row:\s*span 2/,
    );
    expect(css).toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-post-grid--bento \.ii1-post-grid__cell:nth-child\(10n \+ 5\)[\s\S]*?grid-column:\s*span 2/,
    );
    expect(css).toMatch(
      /\.ii1-app--phone-preview \.ii1-profile--tight \.ii1-post-grid\.ii1-post-grid--bento \{[\s\S]*?grid-auto-flow:\s*dense/,
    );
    expect(css).toMatch(
      /\.ii1-profile--tight \.ii1-post-grid--bento \.ii1-post-grid__cell \{[\s\S]*?aspect-ratio:\s*auto/,
    );
    expect(css).toMatch(/\.ii1-post-grid \{[\s\S]*?grid-template-columns:\s*repeat\(3,/);
    expect(css).toMatch(/\.ii1-post-grid__cell \{[\s\S]*?aspect-ratio:\s*1/);
  });

  it("wires the Posts tab to bento and keeps other profile grids square", () => {
    const profile = read("components/feed/Ii1ProfileView.tsx");
    const grid = read("components/feed/Ii1PostGrid.tsx");
    const feed = profile.match(/\{tab === "feed" \? \([\s\S]*?<Ii1PostGrid[\s\S]*?\/>/);
    expect(feed?.[0]).toContain('layout="bento"');
    expect(profile).not.toMatch(/tab === "forks"[\s\S]{0,180}?layout="bento"/);
    expect(profile).not.toMatch(/tab === "tagged"[\s\S]{0,180}?layout="bento"/);
    expect(profile).not.toMatch(/tab === "saved"[\s\S]{0,180}?layout="bento"/);
    expect(grid).toContain('layout = "squares"');
    expect(grid).toContain("ii1-post-grid--bento");
    expect(grid).toContain("onClick={() => onOpen(post.id)}");
    expect(grid).toContain("<video");
    expect(grid).toContain("ii1-post-grid__play");
  });

  it("keeps the Posts tab icon on the same mixed-tile language", () => {
    const profile = read("components/feed/Ii1ProfileView.tsx");
    const icon = profile.match(/case "feed":[\s\S]*?<\/svg>/);
    expect(icon?.[0]).toContain('width="12.9"');
    expect(icon?.[0]).toContain('width="5.9"');
    expect(icon?.[0]).toContain('rx="0.4"');
    expect(icon?.[0]).not.toContain('rx="1.2"');
  });
});
