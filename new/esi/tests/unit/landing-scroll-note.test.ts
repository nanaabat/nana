import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("what Doud makes possible", () => {
  const tsx = readFileSync(join(process.cwd(), "components", "landing-aba", "LandingScrollNote.tsx"), "utf8");
  const css = readFileSync(join(process.cwd(), "app", "landing-scroll-note.css"), "utf8");
  const phoneStart = css.indexOf("@media (max-width: 767px)");
  const phoneEnd = css.indexOf("@media (min-width: 768px)", phoneStart);
  const phone = css.slice(phoneStart, phoneEnd);
  const desktop = css.slice(0, phoneStart);

  it("keeps the pill as the only way to open a recording", () => {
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
    expect(tsx).toContain("esi-landing-scroll-note__pill");
    expect(tsx).toContain('play="open"');
    expect(tsx).not.toContain("esi-landing-scroll-note__film");
    expect(tsx).not.toContain('play="near"');
    expect(css).not.toContain("esi-landing-scroll-note__film");
  });

  it("shortens the phone chapters without changing how a point is laid out", () => {
    expect(phone).toContain("height: calc(100svh - 190px)");
    expect(phone).toContain("min-height: calc(100svh - 190px)");
    expect(phone).not.toContain(".esi-landing-scroll-note__chapter:first-child");
    expect(phone).toContain("font-size: clamp(2.65rem, 11vw, 3.25rem)");
    expect(phone).toContain("font-weight: 700");
    expect(phone).not.toContain("font-size: clamp(1.7rem, 7.2vw, 2.15rem)");
    expect(phone).toContain("padding: 0 1.15rem 3.25rem");
    expect(phone).toContain("margin-top: 2.5rem");
    expect(phone).not.toContain("display: none");
    expect(desktop).toContain("min-height: 88vh");
    expect(desktop).toContain("min-height: 100svh");
  });
});
