import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ANALYTICS_VISITOR_COOKIE,
  SITE_DATA_COOKIE,
  isCookieNoticeHost,
  readSiteDataChoice,
  siteDataAnalyticsAllowed,
  siteDataCookieAssignment,
} from "@/lib/cookies/site-data-choice";
import {
  DOUD_TAB_ICON_DARK,
  DOUD_TAB_ICON_LIGHT,
  ESI_TAB_ICONS,
  doudWellKnownIconPath,
  resolveDoudFaviconTheme,
  tabIconsForHost,
} from "@/lib/seo/host-tab-icons";

describe("host tab icons", () => {
  it("uses the Doud mascot on wedoudin and the ESI mark everywhere else", () => {
    const doud = tabIconsForHost("wedoudin.com");
    const www = tabIconsForHost("www.wedoudin.com");
    const encoded = JSON.stringify(doud);

    expect(encoded).toContain(DOUD_TAB_ICON_DARK);
    expect(encoded).toContain(DOUD_TAB_ICON_LIGHT);
    expect(encoded).toContain("prefers-color-scheme: dark");
    expect(encoded).toContain("prefers-color-scheme: light");
    expect(encoded).not.toContain("favicon");
    expect(encoded).not.toContain("esi-mark");
    expect(encoded).not.toContain("circle");
    expect(www).toEqual(doud);

    for (const host of [
      "esixvv.com",
      "tryesi.com",
      "ii.tryesi.com",
      "vault.tryesi.com",
      "legacy.tryesi.com",
    ]) {
      expect(tabIconsForHost(host)).toEqual(ESI_TAB_ICONS);
      expect(doudWellKnownIconPath(host, "dark")).toBeNull();
    }

    expect(JSON.stringify(tabIconsForHost("nanaabaturkson.com"))).toContain("/nana-archive-mark.svg");
    expect(JSON.stringify(tabIconsForHost("www.nanaabaturkson.com"))).toContain("/nana-archive-mark.svg");
    expect(doudWellKnownIconPath("nanaabaturkson.com", "dark")).toBeNull();

    expect(doudWellKnownIconPath("wedoudin.com", "light")).toBe(DOUD_TAB_ICON_LIGHT);
    expect(doudWellKnownIconPath("www.wedoudin.com", null)).toBe(DOUD_TAB_ICON_DARK);
    expect(resolveDoudFaviconTheme("light", false)).toBe("light");
    expect(resolveDoudFaviconTheme(null, false)).toBe("dark");
    expect(resolveDoudFaviconTheme(null, null)).toBeNull();
  });

  it("points the root layout at host icons and does not ship one static metadata icon", () => {
    const layout = readFileSync(join(process.cwd(), "app", "layout.tsx"), "utf8");
    expect(layout).toContain("tabIconsForHost");
    expect(layout).toContain("generateMetadata");
    expect(layout).toContain("data-site-mark");
    expect(layout).toContain('"/doud.webmanifest"');
    expect(layout).not.toContain("export const metadata");
    const page = readFileSync(join(process.cwd(), "app", "page.tsx"), "utf8");
    expect(page).toContain('isDoudMarketingHost(host) ? "Doud" : "Esi"');
    expect(page).toContain("title: { absolute: title }");
  });

  it("locks the header logo and refresh splash to the host, not the route", () => {
    const logo = readFileSync(join(process.cwd(), "components", "brand", "MarketingHeaderLogo.tsx"), "utf8");
    const header = readFileSync(
      join(process.cwd(), "components", "landing-aba", "LandingSiteHeader.tsx"),
      "utf8",
    );
    const hero = readFileSync(join(process.cwd(), "components", "landing-aba", "DarkHueHero.tsx"), "utf8");
    const css = readFileSync(join(process.cwd(), "app", "landing-site-bar.css"), "utf8");
    const proxy = readFileSync(join(process.cwd(), "proxy.ts"), "utf8");
    const manifest = readFileSync(join(process.cwd(), "public", "doud.webmanifest"), "utf8");

    expect(logo).toContain("esi-host-mark--doud");
    expect(logo).toContain("esi-host-mark--esi");
    expect(logo).toContain("/doud-film/poster.png");
    expect(logo).toContain("/doud-film/poster-light.png");
    expect(header).toContain("<MarketingHeaderLogo />");
    expect(header).not.toContain("doud ? <DoudHeaderLogo />");
    expect(hero).toContain('className="esi-hue-splash__mark"');
    expect(hero).not.toContain('chrome === "doud" ? null');
    expect(css).toContain('html[data-site-mark="doud"] .esi-host-mark--esi');
    expect(css).toContain('html[data-site-mark="doud"] .esi-hue-splash__mark');
    expect(css).toContain("max-height: min(78vh, 640px)");
    expect(css).toContain('html[data-site-mark="esi"] .esi-hue-splash__mark');
    expect(proxy).toContain('pathname === "/apple-touch-icon.png"');
    expect(proxy).toContain('new URL("/doud.webmanifest"');
    expect(manifest).toContain('"name": "Doud"');
    expect(manifest).toContain("/brand/doud-tab-dark.png");
    expect(manifest).toContain("/brand/doud-tab-light.png");
    expect(manifest).not.toContain("esi-mark");
    expect(manifest).not.toContain("maskable");
  });
});

describe("site data cookie choice", () => {
  it("shows the notice on the public marketing hosts and the personal host", () => {
    expect(isCookieNoticeHost("wedoudin.com")).toBe(true);
    expect(isCookieNoticeHost("www.wedoudin.com")).toBe(true);
    expect(isCookieNoticeHost("esixvv.com")).toBe(true);
    expect(isCookieNoticeHost("nanaabaturkson.com")).toBe(true);
    expect(isCookieNoticeHost("www.nanaabaturkson.com")).toBe(true);
    expect(isCookieNoticeHost("ii.tryesi.com")).toBe(false);
    expect(isCookieNoticeHost("vault.tryesi.com")).toBe(false);
    expect(isCookieNoticeHost("legacy.tryesi.com")).toBe(false);
    expect(isCookieNoticeHost("tryesi.com")).toBe(false);
    expect(isCookieNoticeHost("www.esixvv.com")).toBe(false);
  });

  it("keeps analytics off until Accept, and only on notice hosts", () => {
    expect(siteDataAnalyticsAllowed("wedoudin.com", null)).toBe(false);
    expect(siteDataAnalyticsAllowed("esixvv.com", "declined")).toBe(false);
    expect(siteDataAnalyticsAllowed("nanaabaturkson.com", "accepted")).toBe(true);
    expect(siteDataAnalyticsAllowed("ii.tryesi.com", null)).toBe(true);
    expect(siteDataAnalyticsAllowed("vault.tryesi.com", "declined")).toBe(true);
    expect(siteDataAnalyticsAllowed("legacy.tryesi.com", null)).toBe(true);
    expect(readSiteDataChoice(`esi-theme=dark; ${SITE_DATA_COOKIE}=accepted`)).toBe("accepted");
    expect(readSiteDataChoice(`${SITE_DATA_COOKIE}=nope`)).toBeNull();

    const declined = siteDataCookieAssignment("declined", true);
    expect(declined).toContain(`${SITE_DATA_COOKIE}=declined`);
    expect(declined).toContain("SameSite=Lax");
    expect(declined).toContain("Secure");
    expect(declined).not.toContain(ANALYTICS_VISITOR_COOKIE);
  });

  it("mounts the notice from the root layout", () => {
    const layout = readFileSync(join(process.cwd(), "app", "layout.tsx"), "utf8");
    expect(layout).toContain("CookieNotice");
    expect(layout).toContain("isCookieNoticeHost");
    const notice = readFileSync(
      join(process.cwd(), "components", "site", "CookieNotice.tsx"),
      "utf8",
    );
    expect(notice).toContain("This site uses cookies for site data.");
    expect(notice).toContain("Accept");
    expect(notice).toContain("Decline");
    expect(notice).toContain(SITE_DATA_COOKIE);
  });
});
