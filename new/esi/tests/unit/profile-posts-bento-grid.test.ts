import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  POST_BENTO_PACK,
  assignPostBentoSizes,
  engagementScore,
  postBentoCellClass,
} from "@/lib/ii1/post-bento-layout";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

describe("engagementScore", () => {
  it("sums likes, comments, reposts, forks, and saves, not views", () => {
    expect(
      engagementScore({
        likes: 4,
        comments: 3,
        reposts: 2,
        forks: 1,
        saves: 5,
      }),
    ).toBe(15);
    expect(engagementScore({ likes: 1.9, comments: -2, saves: "3" as unknown as number })).toBe(4);
    expect(engagementScore({})).toBe(0);
  });
});

describe("assignPostBentoSizes", () => {
  it("keeps a 3-col pack of 5 and grows the unique leader", () => {
    expect(POST_BENTO_PACK).toBe(5);
    const sizes = assignPostBentoSizes([
      { id: "a", likes: 1 },
      { id: "b", likes: 8, comments: 2 },
      { id: "c", likes: 1 },
      { id: "d", forks: 3 },
      { id: "e" },
    ]);
    expect(sizes).toEqual(["sm", "hero", "sm", "tall", "sm"]);
  });

  it("is deterministic on ties and does not shuffle feed order", () => {
    const posts = [
      { id: "m", likes: 4 },
      { id: "k", likes: 4 },
      { id: "z", likes: 1 },
    ];
    expect(assignPostBentoSizes(posts)).toEqual(["sm", "wide", "sm"]);
    expect(assignPostBentoSizes(posts)).toEqual(assignPostBentoSizes([...posts]));
  });

  it("maps a closer lead to wide or tall, not a random hero", () => {
    expect(
      assignPostBentoSizes([
        { id: "a", likes: 3 },
        { id: "b", likes: 2 },
        { id: "c", likes: 1 },
      ]),
    ).toEqual(["wide", "sm", "sm"]);
    expect(
      assignPostBentoSizes([
        { id: "a", likes: 1 },
        { id: "b", likes: 1 },
        { id: "c", likes: 1 },
        { id: "d", likes: 1 },
        { id: "e", likes: 1 },
        { id: "f", likes: 5 },
        { id: "g", likes: 3 },
      ]),
    ).toEqual(["wide", "sm", "sm", "sm", "sm", "tall", "sm"]);
  });

  it("leaves a zero-engagement pack as 1x1 squares", () => {
    expect(assignPostBentoSizes([{ id: "a" }, { id: "b" }, { id: "c" }])).toEqual(["sm", "sm", "sm"]);
  });
});

describe("II.I phone Mine Posts bento grid", () => {
  it("uses a 3-col scaffold with engagement size classes, not a uniform square grid", () => {
    const css = read("app/ii1-feed.css");
    const phone = css.match(
      /@media \(max-width: 820px\) \{[\s\S]*?\.ii1-profile--tight \.ii1-post-grid\.ii1-post-grid--bento \{[\s\S]*?\n  \}/,
    );
    expect(phone?.[0]).toBeTruthy();
    expect(phone![0]).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))");
    expect(phone![0]).toContain("grid-auto-flow: dense");
    expect(phone![0]).toContain("--ii1-post-bento-gutter: 0.4rem");
    expect(phone![0]).toContain("* 5 / 4");
    expect(phone![0]).not.toMatch(/aspect-ratio:\s*1\s*;/);

    expect(css).toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-post-grid__cell--hero \{[\s\S]*?grid-column:\s*span 2[\s\S]*?grid-row:\s*span 2/,
    );
    expect(css).toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-post-grid__cell--wide \{[\s\S]*?grid-column:\s*span 2/,
    );
    expect(css).toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-post-grid__cell--tall \{[\s\S]*?grid-row:\s*span 2/,
    );
    expect(css).toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-post-grid--bento \.ii1-post-grid__cell \{[\s\S]*?border-radius:\s*0\.75rem/,
    );
    expect(css).not.toMatch(/\.ii1-post-grid--bento \.ii1-post-grid__cell:nth-child\(10n/);
    expect(css).toMatch(
      /\.ii1-app--phone-preview \.ii1-profile--tight \.ii1-post-grid\.ii1-post-grid--bento \{[\s\S]*?grid-template-columns:\s*repeat\(3/,
    );
    expect(css).toMatch(
      /\.ii1-app--phone-preview \.ii1-profile--tight \.ii1-post-grid\.ii1-post-grid--bento \{[\s\S]*?\* 5 \/ 4/,
    );
    expect(css).toMatch(/\.ii1-post-grid \{[\s\S]*?grid-template-columns:\s*repeat\(3,/);
    expect(css).toMatch(/\.ii1-post-grid__media \{[\s\S]*?object-fit:\s*cover/);
  });

  it("wires the Posts tab to bento and keeps other profile grids square", () => {
    const profile = read("components/feed/Ii1ProfileView.tsx");
    const grid = read("components/feed/Ii1PostGrid.tsx");
    const feed = profile.match(/\{tab === "feed" \? \([\s\S]*?<Ii1PostGrid[\s\S]*?\/>/);
    expect(feed?.[0]).toContain('layout="bento"');
    expect(profile).not.toMatch(/tab === "forks"[\s\S]{0,180}?layout="bento"/);
    expect(grid).toContain("assignPostBentoSizes");
    expect(grid).toContain("postBentoCellClass");
    expect(grid).toContain("onClick={() => onOpen(post.id)}");
    expect(grid).toContain("<video");
    expect(postBentoCellClass("hero")).toBe("ii1-post-grid__cell ii1-post-grid__cell--hero");
  });

  it("keeps the Posts tab icon on mixed tiles", () => {
    const profile = read("components/feed/Ii1ProfileView.tsx");
    const icon = profile.match(/case "feed":[\s\S]*?<\/svg>/);
    expect(icon?.[0]).toContain('width="12.9"');
    expect(icon?.[0]).toContain('width="5.9"');
  });
});
