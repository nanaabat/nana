import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("dark hue hero", () => {
  const hero = readFileSync(join(process.cwd(), "components", "landing-aba", "DarkHueHero.tsx"), "utf8");
  const css = readFileSync(join(process.cwd(), "components", "landing-aba", "dark-hue-hero.css"), "utf8");
  const landing = readFileSync(join(process.cwd(), "components", "landing-aba", "AbaLanding.tsx"), "utf8");

  it("gates the opening on dark and leaves the light still hero in place", () => {
    const rest = landing.slice(landing.indexOf("function HomepageRest"), landing.indexOf("function CurrentStory"));

    expect(hero).toContain("useEsiTheme");
    expect(hero).not.toContain('if (theme !== "dark") return null');
    expect(hero).toContain("data-hue-hero={theme}");
    expect(landing.match(/<DarkHueHero/g)?.length).toBe(2);
    expect(landing).not.toContain("<LandingHeroBand still />");
    expect(rest).not.toContain("<HomepageGetInLine />");
    expect(rest.indexOf("<LandingMakingBuddy")).toBeLessThan(rest.indexOf("<LandingOneMoreThing"));
    expect(rest.indexOf("<LandingOneMoreThing")).toBeLessThan(rest.indexOf("<LandingVerseFilm"));
    expect(rest).not.toContain("<LandingScrollStory />");
    expect(rest).not.toContain("<LandingFilm />");
    expect(rest.indexOf("<LandingVerseFilm")).toBeLessThan(rest.indexOf("<LandingCompareWays"));
    expect(rest.indexOf("<LandingCompareWays")).toBeLessThan(rest.indexOf("<LandingFeatureStories"));
    expect(rest).not.toContain("<DoudPossible />");
    expect(rest).not.toContain("<DoudRunSection />");
    expect(rest.indexOf("<LandingFeatureStories")).toBeLessThan(rest.indexOf("<LandingOooReveal"));
    expect(rest.indexOf("<LandingOooReveal")).toBeLessThan(rest.indexOf("<HomepageClose"));
    expect(rest).not.toContain("<LandingChronicleBand");
    expect(css).toContain("html[data-esi-theme=\"dark\"] .esi-hue-bevel");
    expect(css).toContain("background: #000000");
    expect(hero).not.toContain("esi-landing__hero-machine");
    expect(hero).not.toContain("LandingTimeMachine");
    expect(hero).not.toContain("rewind and fast forward for physical creation");
  });

  it("plays the splash on every load, then drafts doud and cycles roles", () => {
    expect(hero).toContain('"/doud-film/poster.png"');
    expect(hero).not.toContain("sessionStorage");
    expect(hero).toContain("prefers-reduced-motion");
    expect(hero).toContain('href="/waitlist"');
    expect(hero).toContain('href="/meet-doud"');
    expect(hero).toContain("esi-landing__begin--quiet");
    expect(hero).toContain(">Your<");
    expect(hero).toContain('aria-label="doud"');
    expect(hero).toContain(">meet doud<");
    expect(hero).toContain(">join douds<");
    expect(hero).not.toContain("Doud is an AI companion");
    const getInLine = readFileSync(
      join(process.cwd(), "components", "time-machine-game", "HomepageHeroGame.tsx"),
      "utf8",
    );
    expect(getInLine).toContain(
      "Doud is your design partner, inside the apps you already use.",
    );
    const making = readFileSync(
      join(process.cwd(), "components", "landing-aba", "LandingMakingBuddy.tsx"),
      "utf8",
    );
    expect(making).toContain("Doud is your making buddy. Got a wild idea? Let's make it.");
    expect(making).toContain("Make with Doud ›");
    expect(making).toContain('href="/waitlist"');
    expect(making).not.toContain("/doud-film/poster.png");
    expect(making).not.toContain("DoudClip");
    expect(making).not.toContain("DOUD_CLIPS.hey");
    expect(getInLine).not.toContain("Build physical things faster.");
    expect(hero.indexOf('href="/meet-doud"')).toBeLessThan(hero.indexOf('href="/waitlist"'));
    const roles = hero.slice(hero.indexOf("const ROLES"), hero.indexOf("] as const"));
    expect(roles.indexOf('"engineer"')).toBeLessThan(roles.indexOf('"architectural designer"'));
    expect(roles.indexOf('"architectural designer"')).toBeLessThan(roles.indexOf('"industrial designer"'));
    expect(roles.indexOf('"product designer"')).toBeLessThan(roles.indexOf('"game designer"'));
    expect(roles.indexOf('"game designer"')).toBeLessThan(roles.indexOf('"builder"'));
    expect(roles).not.toContain('"you"');
    expect(roles.indexOf('"making buddy"')).toBeGreaterThan(roles.indexOf('"machinist"'));
    expect(roles.indexOf('"making buddy"')).toBeLessThan(roles.indexOf('"Everything"'));
    expect(css).toContain("z-index: 600");
    expect(css).toContain("cubic-bezier(0.34, 1.56, 0.64, 1)");
    expect(css).toContain("translateY(16%)");
    expect(css).toContain("corner-top-left-shape: bevel");
    expect(css).toContain("clip-path: polygon(20px 0, calc(100% - 20px) 0, 100% 20px, 100% 100%, 0 100%, 0 20px)");
    expect(css).toContain("background: #ffffff");
    expect(css).not.toContain("#00bcfe");
    expect(css).toContain("#ff4200");
    expect(css).toContain("#000000");
    expect(css).toContain("align-items: flex-start");
    expect(hero).toContain("#8a8a8a");
    expect(hero).toContain("#ff4200");
    expect(css).toContain("rgba(255, 255, 255, 0.08)");
    expect(css).toContain("animation-delay: 0.04s");
    expect(css).toContain("calc(var(--nx) * 0.6s)");
  });
});
