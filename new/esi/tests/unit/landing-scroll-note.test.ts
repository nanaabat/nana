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

  it("shortens the phone points and leaves the desktop chapters tall", () => {
    expect(phone).toContain("min-height: 0");
    expect(phone).not.toContain("min-height: 100svh");
    expect(phone).not.toContain("justify-content: center");
    expect(phone).toContain("padding: 0 1.15rem 4rem");
    expect(phone).toContain("padding-top: 1.25rem");
    expect(phone).toContain("padding-bottom: calc(5.75rem + env(safe-area-inset-bottom))");
    expect(phone).not.toContain("display: none");
    expect(desktop).toContain("min-height: 88vh");
    expect(desktop).toContain("min-height: 100svh");
  });
});
