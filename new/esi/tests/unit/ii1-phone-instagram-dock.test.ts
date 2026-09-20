import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { pickOursDockFaces } from "@/lib/ii1/ours-dock-faces";

const root = process.cwd();

describe("pickOursDockFaces", () => {
  it("keeps unique peer avatars and can include self when peers are thin", () => {
    expect(
      pickOursDockFaces(
        ["https://cdn.example/a.jpg", "https://cdn.example/a.jpg", "https://cdn.example/b.jpg"],
        "https://cdn.example/me.jpg",
      ),
    ).toEqual(["https://cdn.example/a.jpg", "https://cdn.example/b.jpg"]);
    expect(pickOursDockFaces(["https://cdn.example/me.jpg"], "https://cdn.example/me.jpg")).toEqual([
      "https://cdn.example/me.jpg",
    ]);
  });
});

describe("II.I phone Instagram dock", () => {
  it("names Here Mine Line Ours How and does not shrink on scroll", () => {
    const shell = readFileSync(join(root, "components/feed/Ii1DesktopShell.tsx"), "utf8");
    const css = readFileSync(join(root, "app/ii1-feed.css"), "utf8");
    expect(shell).toContain("OursVennMark");
    expect(shell).toContain("ii1-phone-tabs__label");
    expect(shell).toContain('className="ii1-phone-tabs__ours"');
    expect(shell).toMatch(/M12 3\.1s-5\.7 6\.6-5\.7 10\.6/);
    expect(css).toContain("Does not shrink on scroll");
    expect(css).toContain("Same feel as Line dock");
    expect(css).not.toContain("ii1-phone-tabs.is-compact");
    expect(css).toMatch(/\.ii1-phone-tabs__avatar\s*\{[^}]*border-radius:\s*50%/);
    expect(css).toMatch(/\.ii1-phone-tabs__item\.is-active \.ii1-phone-tabs__icon\s*\{[^}]*background:\s*var\(--esi-accent/);
    expect(css).toMatch(/\.ii1-phone-tabs__item\.is-active \.ii1-phone-tabs__label\s*\{[^}]*color:\s*var\(--esi-text/);
    expect(css).toMatch(/@media \(max-width: 820px\)[\s\S]*?\.ii1-phone-top \{[^}]*background:\s*transparent\s*!important/);
    expect(css).toMatch(/@media \(max-width: 820px\)[\s\S]*?\.ii1-phone-top \{[^}]*backdrop-filter:\s*none\s*!important/);
    const layout = readFileSync(join(root, "app/(ii1)/layout.tsx"), "utf8");
    expect(layout).toContain('themeColor: "transparent"');
  });

  it("plays vault-area videos outside an anchor", () => {
    const src = readFileSync(join(root, "components/feed/Ii1PhoneTabPanels.tsx"), "utf8");
    expect(src).toContain("VaultFaceMedia");
    expect(src).toContain('role="link"');
    expect(src).toContain("playInView");
    expect(src).not.toMatch(
      /<Link href=\{href\} className="ii1-phone-home__pill-cover"/,
    );
  });
});
