import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { esiSiteFooter } from "@/components/site/site-footer";
import { ESI_VAULT_WEB_URL } from "@/lib/config/public-hosts";
import { ESI_CONNECT_NAV_LINKS, PUBLIC_CONNECT_NAV_LINKS } from "@/lib/nav/public-site-menu";

const LEGAL = [
  { label: "Privacy", href: "/legal/privacy" },
  { label: "Terms", href: "/legal/terms" },
];

describe("host explore footer", () => {
  it("gives ESI and Doud different Explore and Connect lists", () => {
    const footer = readFileSync(join(process.cwd(), "components", "site", "DoudSiteFooter.tsx"), "utf8");
    expect(footer).toContain("Privacy");
    expect(footer).toContain("Terms");
    expect(footer).toContain("© 2026 Aba HQ, Inc.");
    expect(footer).not.toContain("tryesi");
    expect(footer).not.toContain("doudt-click");
    expect(esiSiteFooter.marketingCopyright).toBe("© 2026 Aba HQ, Inc.");
    expect(LEGAL[0]?.href).toBe("/legal/privacy");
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
