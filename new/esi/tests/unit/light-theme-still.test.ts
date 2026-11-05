import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

describe("light theme still", () => {
  it("stops marketing motion with html[data-esi-theme=light] and keeps reduced motion", () => {
    const still = readFileSync(join(root, "app", "theme-light-still.css"), "utf8");
    const gotYou = readFileSync(join(root, "app", "got-you.css"), "utf8");
    const layout = readFileSync(join(root, "app", "layout.tsx"), "utf8");
    const clip = readFileSync(join(root, "components", "doud-film", "TransparentDoudClip.tsx"), "utf8");
    const film = readFileSync(join(root, "components", "doud-film", "DoudFilm.tsx"), "utf8");
    const dial = readFileSync(join(root, "components", "landing-aba", "LandingTimeMachine.tsx"), "utf8");

    expect(layout).toContain('import "./theme-light-still.css"');
    expect(still).toContain('html[data-esi-theme="light"]');
    expect(still).toContain("animation: none !important");
    expect(still).toContain("transition: none !important");
    expect(still).not.toContain('html[data-esi-theme="dark"]');
    expect(still).toContain(".esi-landing--aba");
    expect(still).toContain(".esi-site-bar");

    expect(gotYou).toContain("@keyframes esi-gotyou-do");
    expect(gotYou).toContain("prefers-reduced-motion");
    expect(gotYou).toContain('html[data-esi-theme="light"] .esi-gotyou__do');
    expect(gotYou).toContain("animation-iteration-count: infinite");

    expect(clip).toContain("useMarketingStill");
    expect(clip).toContain("doud-time-travel.webm");
    expect(clip).toContain("doud-rewind.webm");
    expect(clip).toContain("doud-fast-forward.webm");
    expect(clip).toContain("autoPlay={!still}");
    expect(clip).toContain("video.pause()");
    expect(film).toContain("DOUD_FILM.poster");
    expect(dial).toContain("if (still || puzzle || tapeIndex != null || !isLive || scrubbing) return");
  });
});
