import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("guitar tools film", () => {
  const stage = readFileSync(join(process.cwd(), "components", "landing-aba", "verse-film", "VerseFilmStage.tsx"), "utf8");
  const guitar = readFileSync(join(process.cwd(), "components", "landing-aba", "verse-film", "GuitarDrawings.tsx"), "utf8");
  const css = readFileSync(join(process.cwd(), "app", "landing-verse-film.css"), "utf8");
  const landing = readFileSync(join(process.cwd(), "components", "landing-aba", "AbaLanding.tsx"), "utf8");

  it("switches a guitar through Rhino and Illustrator, then shrinks both versions beside Doud", () => {
    expect(stage).toContain("guitar.3dm");
    expect(stage).toContain("guitar.ai");
    expect(stage).toContain('tool: "Rhino"');
    expect(stage).toContain('tool: "Illustrator"');
    expect(stage).toContain("sketch");
    expect(stage).toContain("Both versions. Doud in the middle.");
    expect(stage).toContain("--vf-shrink");
    expect(stage).toContain("/doud-film/poster.png");
    expect(stage).not.toContain("ksenia");
    expect(stage).not.toContain("Look I");
    expect(stage).not.toContain("dress");
    expect(stage).not.toContain("coat");
    expect(guitar).toContain('strokeWidth={1.35}');
    expect(guitar).not.toContain("Coat");
    expect(css).toContain("calc(460px - var(--vf-shrink, 0) * 180px)");
    expect(css).not.toContain("stroke-width: 2.7");
    expect(css).toContain("background: transparent");
    expect(css).toContain('html[data-esi-theme="light"]');
    expect(landing).toContain("<LandingVerseFilm />");
  });
});