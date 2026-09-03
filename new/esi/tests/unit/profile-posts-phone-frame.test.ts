import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("profile posts phone-home frame", () => {
  it("uses viewport-fixed Posts on phone home (not absolute-only)", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    const block = css.match(/\.ii1-profile-posts\s*\{[^}]+\}/);
    expect(block?.[0]).toBeTruthy();
    expect(block![0]).toMatch(/position:\s*fixed/);
  });

  it("keeps Posts absolute inside phone bezel / phone-preview", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    expect(css).toMatch(
      /\.ii1-app--phone-preview\s+\.ii1-profile-posts[\s\S]*?position:\s*absolute/,
    );
  });

  it("hides phone tabs while Posts is open", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    expect(css).toMatch(
      /\.ii1-app:has\(\.ii1-phone-keepalive__panel\.is-active \.ii1-profile-posts\)[\s\S]{0,280}?\.ii1-phone-tabs\s*\{[^}]*display:\s*none\s*!important/,
    );
  });

  it("does not force 100svh shell lock for Posts on phone home", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    expect(css).not.toMatch(
      /\.ii1-app:has\(\.ii1-profile-posts\):not\(\.ii1-app--phone-preview\)\s*\{[^}]*height:\s*100svh/,
    );
  });

  it("clips horizontal overflow so process rails cannot shove chrome off-screen", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    expect(css).toMatch(/\.ii1-profile-posts__scroll\s*\{[^}]*overflow-x:\s*clip/);
    expect(css).toMatch(/\.ii1-profile-posts\s*\{[^}]*overflow-x:\s*clip/);
  });

  it("caps profile Posts media to a phone-readable max height", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    expect(css).toMatch(/--ii1-posts-media-max:/);
    expect(css).toMatch(
      /\.ii1-profile-posts\s+\.ii1-post--hug\s+\.ii1-post__main[\s\S]*?max-height:\s*var\(--ii1-posts-media-max\)/,
    );
  });

  it("pads post chrome with safe-area inside profile Posts", () => {
    const css = readFileSync(join(process.cwd(), "app/ii1-feed.css"), "utf8");
    expect(css).toMatch(
      /\.ii1-profile-posts\s+\.ii1-post__head[\s\S]*?safe-area-inset-left/,
    );
  });
});
