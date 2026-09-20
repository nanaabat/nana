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
  it("names Wine Mine Line Pine Dine and does not shrink on scroll", () => {
    const shell = readFileSync(join(root, "components/feed/Ii1DesktopShell.tsx"), "utf8");
    const css = readFileSync(join(root, "app/ii1-feed.css"), "utf8");
    expect(shell).toContain("OursVennMark");
    expect(shell).toContain("ii1-phone-tabs__label");
    expect(shell).toContain('className="ii1-phone-tabs__ours"');
    expect(shell).toContain('label: "Wine"');
    expect(shell).toContain('label: "Pine"');
    expect(shell).toContain('label: "Dine"');
    expect(shell).not.toContain('label: "Here"');
    expect(shell).not.toContain('label: "How"');
    expect(shell).not.toContain('label: "Ours"');
    expect(shell).not.toContain('label: "Now"');
    expect(shell).not.toContain('label: "Then"');
    expect(shell).toMatch(/M12 3\.1s-5\.7 6\.6-5\.7 10\.6/);
    expect(shell).toMatch(/circle cx="16\.6" cy="16\.6"/);
    expect(shell).toMatch(/M12 20\.2 3\.8 5\.8h16\.4L12 20\.2Z/);
    expect(css).toContain("Does not shrink on scroll");
    expect(css).toContain("Same feel as Line dock");
    expect(css).not.toContain("ii1-phone-tabs.is-compact");
    expect(css).toMatch(/\.ii1-phone-tabs__avatar\s*\{[^}]*border-radius:\s*50%/);
    expect(css).toMatch(/\.ii1-phone-tabs__item\.is-active \.ii1-phone-tabs__icon\s*\{[^}]*background:\s*var\(--esi-accent/);
    expect(css).toMatch(/\.ii1-phone-tabs__item\.is-active \.ii1-phone-tabs__label\s*\{[^}]*opacity:\s*0/);
    expect(css).toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-phone-top \{[^}]*backdrop-filter:\s*none\s*!important/,
    );
    expect(css).toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-phone-top \{[^}]*-webkit-backdrop-filter:\s*none\s*!important/,
    );
    expect(css).toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-phone-top \{[^}]*position:\s*relative/,
    );
    expect(css).toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-phone-top \{[^}]*padding-top:\s*env\(safe-area-inset-top/,
    );
    expect(css).toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-phone-top \{[^}]*background:\s*var\(--esi-bg/,
    );
    expect(css).toMatch(
      /\.ii1-app:not\(\.ii1-app--phone-preview\)::before \{[^}]*display:\s*none/,
    );
    expect(css).toMatch(
      /html:has\(\.ii1-app\)[\s\S]*?background:\s*var\(--esi-bg/,
    );
    expect(css).not.toMatch(
      /html:has\(\.ii1-app\)[\s\S]{0,400}?background:\s*transparent\s*!important/,
    );
    expect(css).toMatch(
      /\.ii1-search__header \{[^}]*backdrop-filter:\s*none/,
    );
    expect(css).toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-search__header \{[^}]*backdrop-filter:\s*none\s*!important/,
    );
    expect(css).not.toMatch(
      /\.ii1-search__header \{[^}]*background:\s*var\(--esi-bg/,
    );
    expect(css).toMatch(
      /\.ii1-app\[data-ii1-tab="home"\] \.ii1-post,[\s\S]*?border:\s*none\s*!important/,
    );
    expect(css).toMatch(
      /\.ii1-app\[data-ii1-tab="home"\] \.ii1-post__main img,[\s\S]*?border:\s*none\s*!important/,
    );
    expect(css).not.toMatch(
      /\.ii1-app\[data-ii1-tab="home"\] \.ii1-phone-top:not\(\.ii1-phone-top--profile\) \{[^}]*display:\s*contents/,
    );
    expect(css).not.toMatch(
      /\.ii1-app\[data-ii1-tab="home"\] \.ii1-phone-top:not\(\.ii1-phone-top--profile\) \.ii1-phone-top__brand \{[^}]*position:\s*fixed/,
    );
    expect(css).not.toMatch(
      /\.ii1-app\[data-ii1-tab="home"\] \.ii1-phone-top:not\(\.ii1-phone-top--profile\) \.ii1-phone-top__actions \{[^}]*position:\s*fixed/,
    );
    expect(css).not.toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-phone-top \{[^}]*position:\s*sticky/,
    );
    expect(css).not.toMatch(
      /@media \(max-width: 820px\)[\s\S]*?\.ii1-phone-top \{[^}]*position:\s*fixed;/,
    );
    expect(css).toMatch(
      /\.ii1-app\[data-ii1-tab="explore"\] \.ii1-app__body,[\s\S]*?\.ii1-app\[data-ii1-tab="messages"\] \.ii1-app__body,[\s\S]*?\.ii1-app\[data-ii1-tab="search"\] \.ii1-app__body \{[^}]*padding-top:\s*env\(safe-area-inset-top/,
    );
    expect(css).toMatch(
      /\.ii1-app\[data-ii1-tab="home"\] \.ii1-app__body \{[^}]*padding-top:\s*0;/,
    );
    expect(css).toMatch(
      /\.ii1-app\[data-ii1-tab="home"\] \.ii1-phone-home,[\s\S]*?\.ii1-app\[data-ii1-tab="home"\] \.ii1-feed \{[^}]*padding-top:\s*0;/,
    );
    expect(css).toMatch(
      /\.ii1-app\[data-ii1-tab="profile"\] \.ii1-app__body \{[^}]*padding-top:\s*0;/,
    );
    expect(css).toMatch(
      /\.ii1-profile__avatar \{[^}]*border-radius:\s*50%/,
    );
    const layout = readFileSync(join(root, "app/(ii1)/layout.tsx"), "utf8");
    expect(layout).toContain('color: "#ffffff"');
    expect(layout).toContain('color: "#1a1a1c"');
    expect(layout).toContain('statusBarStyle: "default"');
    expect(layout).not.toContain('statusBarStyle: "black-translucent"');
    expect(layout).not.toContain('themeColor: "#00000000"');
    expect(layout).not.toContain('themeColor: "transparent"');
    const pwa = readFileSync(join(root, "components/explore/Ii1PwaRegister.tsx"), "utf8");
    expect(pwa).not.toContain("#00000000");
    expect(pwa).toContain("syncAppleStatusBarStyle");
    const status = readFileSync(join(root, "lib/ii1/standalone-display.ts"), "utf8");
    expect(status).toContain('meta.setAttribute("content", "default")');
    expect(status).not.toMatch(/setAttribute\("content",\s*(standalone \? )?"black-translucent"/);
  });

  it("keeps phone profile tabs to Posts Vault Line Activity Fork", () => {
    const profile = readFileSync(join(root, "components/feed/Ii1ProfileView.tsx"), "utf8");
    const settings = readFileSync(join(root, "components/feed/Ii1ProfileSettings.tsx"), "utf8");
    const social = readFileSync(join(root, "components/feed/Ii1SocialGraph.tsx"), "utf8");
    const css = readFileSync(join(root, "app/ii1-feed.css"), "utf8");
    expect(profile).toContain('["feed", "Posts"]');
    expect(profile).toContain('["pinned", "Vault"]');
    expect(profile).toContain('["lines", "Line"]');
    expect(profile).toContain('["pulse", "Activity"]');
    expect(profile).toContain('["forks", "Fork"]');
    expect(profile).not.toContain("ii1-profile__handle-row--top");
    expect(profile).toContain("Ii1PulseTimePills");
    expect(profile).not.toContain("Contribution calendar");
    expect(css).toMatch(/\.ii1-profile__avatar \{[^}]*clip-path:\s*circle\(50%\)/);
    expect(css).toMatch(/\.ii1-profile__tabs--phone \.ii1-profile__tab \{[^}]*flex:\s*1 1 0/);
    expect(css).toContain("ii1-time-pill");
    expect(settings).toContain('label: "Process"');
    expect(settings).toContain('label: "Tagged"');
    expect(settings).toContain('label: "Drafts"');
    expect(settings).toContain('label: "Saved"');
    expect(social).toContain(">followers<");
    expect(social).toContain(">following<");
    expect(social).toContain(">forks<");
    expect(social).toContain(">friends<");
    expect(social).toContain(">haters<");
    expect(social).toContain(">lovers<");
    expect(social).not.toMatch(/<span>posts<\/span>/);
    expect(social).not.toMatch(/<span>vaults<\/span>/);
    expect(social).not.toMatch(/<span>contributions<\/span>/);
  });

  it("scrolls Vault home marks with the first card, not a fixed frost bar", () => {
    const css = readFileSync(join(root, "app/vault-phone.css"), "utf8");
    const appLayout = readFileSync(join(root, "app/(app)/layout.tsx"), "utf8");
    const bar = css.match(/\.esi-workspace--vault-app \.esi-vault-app-bar \{[^}]+\}/);
    expect(bar?.[0]).toBeTruthy();
    expect(bar![0]).toMatch(/position:\s*relative/);
    expect(bar![0]).toMatch(/padding-top:\s*env\(safe-area-inset-top/);
    expect(bar![0]).toMatch(/background:\s*var\(--esi-bg\)/);
    expect(bar![0]).not.toMatch(/position:\s*fixed/);
    expect(bar![0]).not.toMatch(/position:\s*sticky/);
    expect(bar![0]).not.toMatch(/display:\s*contents/);
    expect(css).toMatch(
      /\.esi-workspace--vault-app \.esi-vault-phone \{[^}]*position:\s*relative/,
    );
    expect(css).toMatch(
      /\.esi-workspace--vault-app \.esi-vault-app-bar__menu,[\s\S]*?backdrop-filter:\s*none\s*!important/,
    );
    expect(css).not.toMatch(
      /\.esi-workspace\.esi-workspace--vault-app::before \{[\s\S]*?height:\s*env\(safe-area-inset-top/,
    );
    expect(css).toMatch(
      /\.esi-workspace--vault-app \.esi-vault-app-bar__menu,[\s\S]*?background:\s*var\(--esi-surface\)/,
    );
    expect(css).toMatch(
      /\.esi-vaults-dock\.esi-vaults-dock--phone\.is-edge-bottom \{[\s\S]*?backdrop-filter:\s*blur/,
    );
    expect(appLayout).toContain('statusBarStyle: "default"');
    expect(appLayout).not.toContain('statusBarStyle: "black-translucent"');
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
