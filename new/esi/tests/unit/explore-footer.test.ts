import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { esiSiteFooter, getEsiSiteFooterSections } from "@/components/site/site-footer";
import { ESI_VAULT_WEB_URL } from "@/lib/config/public-hosts";
import { ESI_CONNECT_NAV_LINKS, PUBLIC_CONNECT_NAV_LINKS } from "@/lib/nav/public-site-menu";

const LEGAL = [
  { label: "Privacy", href: "/legal/privacy" },
  { label: "Terms", href: "/legal/terms" },
];

describe("host explore footer", () => {
  it("gives ESI and Doud different Explore and Connect lists", () => {
    const footer = readFileSync(join(process.cwd(), "components", "site", "EsiSiteFooter.tsx"), "utf8");
    const yc = readFileSync(join(process.cwd(), "app", "yc", "doud", "page.tsx"), "utf8");
    expect(footer).toContain('getEsiSiteFooterSections("landing", host)');
    expect(footer).not.toContain("esi-site-footer__wordmark");
    expect(footer).toContain("esiSiteFooter.marketingCopyright");
    expect(yc).toContain('variant="landing"');

    const esi = getEsiSiteFooterSections("landing", "esixvv.com");
    const doud = getEsiSiteFooterSections("landing", "wedoudin.com");
    const wwwDoud = getEsiSiteFooterSections("landing", "www.wedoudin.com");

    expect(esi.map((section) => section.title)).toEqual(["Explore", "Connect", "Legal"]);
    expect(doud.map((section) => section.title)).toEqual(["Explore", "Connect", "Legal"]);
    expect(esi).not.toEqual(doud);
    expect(wwwDoud).toEqual(doud);

    expect(esi[0]?.links).toEqual([
      { label: "Home", href: "/" },
      { label: "Doud", href: "https://wedoudin.com" },
      { label: "OOO", href: "/ooo" },
    ]);
    expect(esi[1]?.links).toEqual([
      { label: "Instagram", href: "https://instagram.com/esixvv" },
      { label: "X", href: "https://x.com/esixvv" },
      { label: "@esi", href: "https://ii.tryesi.com/u/esi" },
      { label: "@esi", href: "https://vault.tryesi.com/u/esi" },
    ]);
    expect(esi[2]?.links).toEqual(LEGAL);

    expect(doud[0]?.links.map((link) => link.label)).toEqual([
      "Home",
      "Sneak Peek",
      "Doud't Click",
      "Becoming Doud",
    ]);
    expect(doud[0]?.links.map((link) => link.href)).toEqual([
      "/",
      "/sneak-peek",
      "/doudt-click",
      "/becoming-doud",
    ]);
    expect(doud[1]?.links).toEqual([
      { label: "Instagram", href: "https://instagram.com/wedoudin" },
      { label: "X", href: "https://x.com/wedoudin" },
      { label: "@doud", href: "https://ii.tryesi.com/u/doud" },
      { label: "@doud", href: "https://vault.tryesi.com/u/doud" },
    ]);
    expect(doud[2]?.links).toEqual(LEGAL);
    expect(esiSiteFooter.marketingCopyright).toBe("© 2026 Aba HQ, Inc.");
    expect(ESI_VAULT_WEB_URL).toBe("https://vault.tryesi.com");
  });

  it("shows the host username on II.I and Vault connect rows", () => {
    const esiIii = ESI_CONNECT_NAV_LINKS.find((link) => link.id === "iii");
    const esiVault = ESI_CONNECT_NAV_LINKS.find((link) => link.id === "vault");
    const doudIii = PUBLIC_CONNECT_NAV_LINKS.find((link) => link.id === "iii");
    const doudVault = PUBLIC_CONNECT_NAV_LINKS.find((link) => link.id === "vault");

    expect(esiIii).toMatchObject({
      display: "@esi",
      href: "https://ii.tryesi.com/u/esi",
      glyph: "douding",
    });
    expect(esiVault).toMatchObject({
      display: "@esi",
      href: "https://vault.tryesi.com/u/esi",
      glyph: "douds",
    });
    expect(doudIii).toMatchObject({
      display: "@doud",
      href: "https://ii.tryesi.com/u/doud",
      glyph: "douding",
    });
    expect(doudVault).toMatchObject({
      display: "@doud",
      href: "https://vault.tryesi.com/u/doud",
      glyph: "douds",
    });

    expect(ESI_CONNECT_NAV_LINKS.filter((link) => link.id === "instagram" || link.id === "x").map((link) => link.display)).toEqual([
      "@esixvv",
      "@esixvv",
    ]);
    expect(PUBLIC_CONNECT_NAV_LINKS.filter((link) => link.id === "instagram" || link.id === "x").map((link) => link.display)).toEqual([
      "@wedoudin",
      "@wedoudin",
    ]);
  });
});
