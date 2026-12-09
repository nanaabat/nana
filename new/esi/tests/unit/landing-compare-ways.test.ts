import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("roof comparison", () => {
  const tsx = readFileSync(join(process.cwd(), "components", "landing-aba", "LandingCompareWays.tsx"), "utf8");
  const clips = readFileSync(join(process.cwd(), "components", "landing-aba", "doud-clips.ts"), "utf8");
  const css = readFileSync(join(process.cwd(), "app", "landing-compare-ways.css"), "utf8");
  const landing = readFileSync(join(process.cwd(), "components", "landing-aba", "AbaLanding.tsx"), "utf8");

  it("keeps the old roof files and plays Doud drawing on the chair", () => {
    expect(tsx).toContain('useState<Way>("doud")');
    expect(tsx).toContain("it should dip");
    expect(tsx).toContain("lift one side?");
    expect(tsx).toContain("14 m");
    expect(tsx).toContain("prefers-reduced-motion");
    expect(tsx).not.toContain("DOUD_CLIPS.freecad.plain");
    expect(tsx).not.toContain("DOUD_CLIPS.mascot");
    expect(tsx).not.toContain("A suggested line on the chair in FreeCAD.");
    expect(tsx).not.toContain("The same chair, without Doud.");
    expect(tsx).not.toContain("DOUD_CLIPS.freecad.withDoud");
    expect(tsx).toContain("DOUD_CLIPS.fullFreecad");
    expect(tsx).toContain("DOUD_CLIPS.oldWay");
    expect(tsx).not.toContain("DOUD_CLIPS.hey");
    expect(clips).toContain('src: "/doud-clips/full-freecad.mp4"');
    expect(clips).toContain('poster: "/doud-clips/full-freecad.png"');
    expect(clips).toContain('src: "/doud-clips/old-way.mp4"');
    expect(clips).toContain('poster: "/doud-clips/old-way.png"');
    expect(tsx).toContain('play="near"');
    expect(tsx).not.toContain("<video");
    for (const name of ["roof.3dm", "roof sketch", "roof.ai", "roof.png", "roof.stp", "roof.indd", "roofinal.3dm"]) {
      expect(tsx).toContain(name);
    }
    expect(tsx).not.toContain("Replay");
    expect(tsx).not.toContain("#ff4200");
    expect(css).toContain("stroke-width: 6.4");
    expect(css).toContain("stroke-width: 4");
    expect(css).not.toContain("stroke-width: 4.6");
    expect(css).not.toContain("#ff4200");
    expect(landing).toContain("<LandingCompareWays />");
    expect(landing).not.toContain('chrome === "doud" ? null');
  });
});
