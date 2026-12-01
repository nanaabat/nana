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

    expect(landing).toContain('theme === "dark"');
    const rest = landing.slice(landing.indexOf("function HomepageRest"), landing.indexOf("function CurrentStory"));

    expect(landing).not.toContain("<LandingHeroBand still />");
    expect(landing.match(/<DarkHueHero/g)?.length).toBe(2);
    expect(landing).not.toContain("<LandingDeferredStory />");
    expect(rest).not.toContain("<HomepageGetInLine />");
    expect(rest.indexOf("<LandingMakingBuddy />")).toBeLessThan(rest.indexOf("<LandingOneMoreThing />"));
    expect(rest).not.toContain("Doud Travel");
    expect(hero).toContain("TransparentDoudClip");
    expect(hero).toContain("!still && clip");
    expect(hero).toContain('kind={clip === "rewind" ? "rewind" : "forward"}');
    expect(film).toContain("useMarketingStill");
    expect(clip).toContain("useMarketingStill");
    expect(clip).toContain("autoPlay={!still}");
    expect(clip).toContain("video.pause()");
  });
});
