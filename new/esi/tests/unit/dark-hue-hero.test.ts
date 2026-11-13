import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("dark hue hero", () => {
  const hero = readFileSync(join(process.cwd(), "components", "landing-aba", "DarkHueHero.tsx"), "utf8");
  const css = readFileSync(join(process.cwd(), "components", "landing-aba", "dark-hue-hero.css"), "utf8");
  const landing = readFileSync(join(process.cwd(), "components", "landing-aba", "AbaLanding.tsx"), "utf8");

  it("gates the opening on dark and leaves the light still hero in place", () => {
    const lightStart = landing.indexOf("<LandingHeroBand still />");
    const dark = landing.slice(landing.indexOf('if (theme === "dark")'), lightStart);
    const light = landing.slice(lightStart, landing.indexOf("/**"));

    expect(hero).toContain('useEsiTheme');
    expect(hero).toContain('if (theme !== "dark") return null');
    const rest = landing.slice(landing.indexOf("function HomepageRest"), landing.indexOf("function CurrentStory"));

    expect(dark).toContain("<DarkHueHero");
    expect(dark).toContain("<HomepageRest />");
    expect(dark.indexOf("<DarkHueHero")).toBeLessThan(dark.indexOf("<HomepageRest />"));
    expect(light).toContain("<LandingHeroBand still />");
    expect(light).toContain("<HomepageRest />");
    expect(light).not.toContain("<HomepageHeroGame still />");
    expect(rest.indexOf("<HomepageGetInLine />")).toBeLessThan(rest.indexOf("<LandingOneMoreThing />"));
    expect(rest.indexOf("<LandingOneMoreThing />")).toBeLessThan(rest.indexOf("<LandingScrollStory />"));
    expect(rest.indexOf("<HomepagePossible />")).toBeLessThan(rest.indexOf("<LandingOooReveal />"));
    expect(rest.indexOf("<LandingOooReveal />")).toBeLessThan(rest.indexOf("<LandingChronicleBand"));
    expect(rest.indexOf("<LandingChronicleBand")).toBeLessThan(rest.indexOf("<HomepageClose />"));
    expect(hero).not.toContain("esi-landing__hero-machine");
    expect(hero).not.toContain("LandingTimeMachine");
    expect(hero).not.toContain("rewind and fast forward for physical creation");
  });

  it("plays the splash on every load, then drafts doud and cycles roles", () => {
    expect(hero).toContain('"/doud-film/poster.png"');
    expect(hero).not.toContain("sessionStorage");
    expect(hero).toContain("prefers-reduced-motion");
    expect(hero).toContain('href="/waitlist"');
    expect(hero).toContain('href="/joindoudcampus"');
    expect(hero).toContain("esi-landing__begin--quiet");
    expect(hero).toContain(">Your<");
    expect(hero).toContain('aria-label="doud"');
    expect(hero).not.toContain('aria-label="for doud"');
    expect(hero).toContain(">for doud<");
    expect(hero).toContain(">for douds<");
    expect(hero.indexOf('href="/joindoudcampus"')).toBeLessThan(hero.indexOf('href="/waitlist"'));
    const roles = hero.slice(hero.indexOf("const ROLES"), hero.indexOf("] as const"));
    expect(roles.indexOf('"engineer"')).toBeLessThan(roles.indexOf('"architectural designer"'));
    expect(roles.indexOf('"architectural designer"')).toBeLessThan(roles.indexOf('"industrial designer"'));
    expect(roles.indexOf('"you"')).toBeLessThan(roles.lastIndexOf('"Everything"'));
    expect(css).toContain("z-index: 600");
    expect(css).toContain("cubic-bezier(0.34, 1.56, 0.64, 1)");
    expect(css).toContain("translateY(42%)");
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
