import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("what Doud makes possible", () => {
  const tsx = readFileSync(join(process.cwd(), "components", "landing-aba", "LandingScrollNote.tsx"), "utf8");
  const css = readFileSync(join(process.cwd(), "app", "landing-scroll-note.css"), "utf8");
  const phone = css.slice(css.indexOf("@media (max-width: 767px)"));
  const desktop = css.slice(0, css.indexOf("@media (max-width: 767px)"));

  it("keeps the five points and plays each recording above the title on the phone", () => {
    for (const title of [
      "Inside your apps",
      "Every version, kept",
      "One memory, every app",
      "You decide",
      "The right people",
    ]) {
      expect(tsx).toContain(`title: "${title}"`);
    }
    expect(tsx).toContain("What Doud makes possible.");
    expect(tsx).toContain('className="esi-landing-scroll-note__film"');
    expect(tsx).toContain('play="near"');
    expect(tsx.indexOf("esi-landing-scroll-note__film")).toBeLessThan(tsx.indexOf("<h2>{item.title}</h2>"));
    expect(tsx).not.toContain("<figcaption");
  });

  it("drops the tall phone chapters and hides the floating pill", () => {
    expect(phone).toContain("min-height: 0");
    expect(phone).not.toContain("min-height: 100svh");
    expect(phone).toContain("margin-top: 3.5rem");
    expect(phone).toContain("display: none");
    expect(phone).toContain("aspect-ratio: 16 / 9");
    expect(phone).toContain("border: 3px solid #2a2a2e");
    expect(desktop).toContain("min-height: 88vh");
    expect(desktop).toContain(".esi-landing-scroll-note__film {\n  display: none;");
  });
});
