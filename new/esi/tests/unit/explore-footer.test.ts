import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { esiSiteFooter, getEsiSiteFooterSections } from "@/components/site/site-footer";
import { ESI_VAULT_WEB_URL } from "@/lib/config/public-hosts";

describe("shared explore footer", () => {
  it("uses one Explore and Connect footer on every page", () => {
    const footer = readFileSync(join(process.cwd(), "components", "site", "EsiSiteFooter.tsx"), "utf8");
    const yc = readFileSync(join(process.cwd(), "app", "yc", "doud", "page.tsx"), "utf8");
    expect(footer).toContain('getEsiSiteFooterSections("landing")');
    expect(footer).not.toContain("esi-site-footer__wordmark");
    expect(footer).toContain("esiSiteFooter.marketingCopyright");
    expect(yc).toContain('variant="landing"');

    const sections = getEsiSiteFooterSections("landing");
    expect(sections.map((section) => section.title)).toEqual(["Explore", "Connect", "Legal"]);
    expect(sections[0]?.links.map((link) => link.label)).toEqual([
      "Home",
      "Sneak Peek",
      "Doud't Click",
      "Becoming Doud",
    ]);
    expect(sections[1]?.links.map((link) => ({ label: link.label, href: link.href }))).toEqual([
      { label: "Instagram", href: "https://instagram.com/wedoudin" },
      { label: "X", href: "https://x.com/wedoudin" },
      { label: "Douding", href: "/u/doud" },
      { label: "Douds", href: ESI_VAULT_WEB_URL },
      { label: "Contact", href: "/contact-sales" },
      { label: "Sign in", href: "/login" },
    ]);
    expect(sections[2]?.links.map((link) => link.label)).toEqual(["Privacy", "Terms"]);
    expect(esiSiteFooter.marketingCopyright).toBe("© 2026 Aba HQ, Inc.");
    expect(ESI_VAULT_WEB_URL).toBe("https://vault.tryesi.com");
  });
});
