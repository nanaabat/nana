import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("light homepage still", () => {
  it("restores the pre-tape story in light and keeps dark clips", () => {
    const landing = readFileSync(join(process.cwd(), "components", "landing-aba", "AbaLanding.tsx"), "utf8");
    const hero = readFileSync(
      join(process.cwd(), "components", "time-machine-game", "HomepageHeroGame.tsx"),
      "utf8",
    );
    const film = readFileSync(join(process.cwd(), "components", "doud-film", "DoudFilm.tsx"), "utf8");
    const clip = readFileSync(
      join(process.cwd(), "components", "doud-film", "TransparentDoudClip.tsx"),
      "utf8",
    );

    const lightStart = landing.indexOf("<LandingHeroBand still />");
    const dark = landing.slice(landing.indexOf('if (theme === "dark")'), lightStart);
    const light = landing.slice(lightStart, landing.indexOf("/**"));

    expect(landing).toContain('theme === "dark"');
    expect(light).toContain("<LandingHeroBand still />");
    expect(light).toContain("<HomepageGetInLine />");
    expect(light).toContain("<HomepageHeroGame still />");
    expect(light.indexOf("<HomepageGetInLine />")).toBeLessThan(light.indexOf("<HomepageHeroGame still />"));
    expect(light).not.toContain("<LandingDeferredStory />");
    expect(dark).toContain("<DarkHueHero");
    expect(dark).not.toContain("<LandingHeroBand />");
    expect(dark.indexOf("<DarkHueHero")).toBeLessThan(dark.indexOf("<HomepageGetInLine />"));
    expect(dark.indexOf("<HomepageGetInLine />")).toBeLessThan(dark.indexOf("<LandingDeferredStory />"));
    expect(hero).toContain("TransparentDoudClip");
    expect(hero).toContain("!still && clip");
    expect(hero).toContain('kind={clip === "rewind" ? "rewind" : "forward"}');
    expect(film).toContain("useMarketingStill");
    expect(clip).toContain("useMarketingStill");
    expect(clip).toContain("autoPlay={!still}");
    expect(clip).toContain("video.pause()");
  });
});
