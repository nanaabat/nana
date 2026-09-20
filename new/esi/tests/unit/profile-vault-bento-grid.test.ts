import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { assignVaultBentoSizes, vaultBentoCellClass, vaultBentoScore } from "@/lib/ii1/vault-bento-layout";
import { projectsToPins } from "@/lib/morpho/ii1-profile-data";
import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";

const root = process.cwd();

function read(rel: string): string {
  return readFileSync(join(root, rel), "utf8");
}

describe("vaultBentoScore", () => {
  it("sums views plus likes, comments, forks, and saves", () => {
    expect(
      vaultBentoScore({
        views: 10,
        likes: 4,
        comments: 3,
        forks: 2,
        saves: 1,
      }),
    ).toBe(20);
    expect(vaultBentoScore({ views: 1.9, likes: -2, saves: "3" as unknown as number })).toBe(4);
    expect(vaultBentoScore({})).toBe(0);
  });
});

describe("assignVaultBentoSizes", () => {
  it("grows the unique views-and-engagement leader on a pack of 5", () => {
    const sizes = assignVaultBentoSizes([
      { id: "a", views: 1 },
      { id: "b", views: 20, likes: 4 },
      { id: "c", likes: 1 },
      { id: "d", forks: 2 },
      { id: "e" },
    ]);
    expect(sizes).toEqual(["sm", "hero", "sm", "tall", "sm"]);
  });

  it("is deterministic on ties and keeps list order", () => {
    const items = [
      { id: "m", views: 4 },
      { id: "k", views: 4 },
      { id: "z", views: 1 },
    ];
    expect(assignVaultBentoSizes(items)).toEqual(["sm", "wide", "sm"]);
    expect(assignVaultBentoSizes(items)).toEqual(assignVaultBentoSizes([...items]));
  });
});

describe("Mine Vault 3-col bento", () => {
  it("uses a 3-col scaffold, not a 2-up masonry", () => {
    const css = read("app/ii1-feed.css");
    const profile = read("components/feed/Ii1ProfileView.tsx");
    expect(css).toMatch(/\.ii1-pins__bento \{[\s\S]*?grid-template-columns:\s*repeat\(3,/);
    expect(css).toMatch(/\.ii1-pins__bento \{[\s\S]*?grid-auto-flow:\s*dense/);
    expect(css).toMatch(/\.ii1-pins__bento \.ii1-vault-still--wide \{[\s\S]*?grid-column:\s*span 2/);
    expect(css).toMatch(/\.ii1-pins__bento \.ii1-vault-still--tall \{[\s\S]*?grid-row:\s*span 2/);
    expect(css).toMatch(/\.ii1-pins__bento \.ii1-vault-still--hero \{[\s\S]*?grid-column:\s*span 2[\s\S]*?grid-row:\s*span 2/);
    expect(css).toMatch(/\.ii1-pins__bento \.ii1-vault-still__media img[\s\S]*?object-fit:\s*cover/);
    expect(profile).toContain("assignVaultBentoSizes");
    expect(profile).toContain("ii1-pins__bento");
    expect(profile).not.toContain("packVaultMasonry");
    expect(profile).not.toContain("ii1-pins__twos");
    expect(css).toMatch(/\.ii1-pins__bento \.ii1-vault-still \{[\s\S]*?aspect-ratio:\s*1/);
    expect(profile).toContain("ii1-profile__grid-wrap--bleed");
    expect(profile).toMatch(/tab === "pinned"\s*\n\s*\? gridWrapClass/);
    const vaultWrap = css.match(/\.ii1-profile__vault-wrap \{[\s\S]*?\n\}/);
    expect(vaultWrap?.[0]).toBeTruthy();
    expect(vaultWrap![0]).not.toMatch(/width:\s*100%/);
    expect(css).toMatch(
      /\.ii1-profile__grid-wrap--bleed,[\s\S]*?\.ii1-profile__vault-wrap\.ii1-profile__grid-wrap--bleed \{[\s\S]*?width:\s*auto/,
    );
    expect(profile).not.toContain("Customize your pins");
    expect(profile).not.toContain("Customize");
    expect(vaultBentoCellClass("hero")).toBe("ii1-vault-still ii1-vault-still--hero");
  });

  it("keeps the Vault tab icon as a quiet stroke 2x2, distinct from Posts", () => {
    const profile = read("components/feed/Ii1ProfileView.tsx");
    const vault = profile.match(/case "pinned":[\s\S]*?<\/svg>/);
    const posts = profile.match(/case "feed":[\s\S]*?<\/svg>/);
    expect(vault?.[0]).toContain('fill="none"');
    expect(vault?.[0]).toContain('strokeWidth="1.35"');
    expect(vault?.[0]).toContain('x="13.2"');
    expect(vault?.[0]).toContain('y="13.2"');
    expect(vault?.[0]).not.toContain('width="12.9"');
    expect(vault?.[0]).not.toContain('fill="currentColor"');
    expect(posts?.[0]).toContain('fill="currentColor"');
    expect(posts?.[0]).toContain('width="12.9"');
    expect(posts?.[0]).toContain('width="5.9"');
  });

  it("copies vault views and engagement onto pin cards", () => {
    const project: PublicProjectSummary = {
      id: "p1",
      title: "Studio",
      slug: "studio",
      state_count: 3,
      last_state_at: "2026-07-01T00:00:00.000Z",
      visibility: "public",
      public_page_visits: 11,
      star_count: 5,
      trace_count: 2,
      fork_count: 3,
      share_count: 1,
    };
    const [pin] = projectsToPins([project], null);
    expect(pin).toMatchObject({
      id: "p1",
      views: 11,
      likes: 5,
      comments: 2,
      forks: 3,
      saves: 1,
    });
  });
});
