import { describe, expect, it } from "vitest";
import {
  hostFollowsOs,
  isEsiPreviewHost,
  isMarketingLightLocked,
  OS_FOLLOW_HOSTS,
  resolveEsiTheme,
} from "@/lib/theme/resolve-esi-theme";
import { resolveLandingThemeFromInputs } from "@/lib/theme/resolve-server-landing-theme";
import { ESI_MAIN_WEB_URL } from "@/lib/config/public-hosts";

describe("landing theme (esi-test + esi-main + tryesi.com)", () => {
  const mainHost = new URL(ESI_MAIN_WEB_URL).hostname;

  it("includes production hosts in OS_FOLLOW_HOSTS", () => {
    expect(OS_FOLLOW_HOSTS).toContain("esi-test.vercel.app");
    expect(OS_FOLLOW_HOSTS).toContain("esi-main.vercel.app");
    expect(OS_FOLLOW_HOSTS).toContain(mainHost);
    expect(OS_FOLLOW_HOSTS).toContain("www.tryesi.com");
    expect(OS_FOLLOW_HOSTS).toContain("ii.tryesi.com");
  });

  it("follows OS on esi-test landing", () => {
    expect(hostFollowsOs("esi-test.vercel.app")).toBe(true);
    expect(isMarketingLightLocked("esi-test.vercel.app")).toBe(false);
    expect(resolveEsiTheme(null, "/", false, "esi-test.vercel.app")).toBe("dark");
    expect(resolveEsiTheme(null, "/", true, "esi-test.vercel.app")).toBe("light");
  });

  it("follows OS on the tryesi.com homepage", () => {
    expect(hostFollowsOs(mainHost)).toBe(true);
    expect(isMarketingLightLocked(mainHost)).toBe(false);
    expect(resolveEsiTheme(null, "/", false, mainHost)).toBe("dark");
    expect(resolveEsiTheme(null, "/", false, "www.tryesi.com")).toBe("dark");
    expect(resolveEsiTheme(null, "/", true, mainHost)).toBe("light");
    expect(resolveEsiTheme("dark", "/", true, mainHost)).toBe("dark");
    expect(resolveEsiTheme("light", "/", false, mainHost)).toBe("light");
    expect(
      resolveLandingThemeFromInputs({
        pathname: "/",
        host: mainHost,
        forcedTheme: null,
        cookieTheme: null,
        prefersLight: false,
      }),
    ).toBe("dark");
    expect(
      resolveLandingThemeFromInputs({
        pathname: "/",
        host: mainHost,
        forcedTheme: null,
        cookieTheme: null,
        prefersLight: true,
      }),
    ).toBe("light");
  });

  it("keeps a saved layout theme on the homepage and in the app", () => {
    expect(resolveEsiTheme(null, "/workspace", false, mainHost)).toBe("dark");
    expect(resolveEsiTheme(null, "/", false, "localhost")).toBe("dark");
    expect(resolveEsiTheme("dark", "/", false, "localhost")).toBe("dark");
    expect(resolveEsiTheme(null, "/product/echo", false, mainHost)).toBe("dark");
    expect(
      resolveLandingThemeFromInputs({
        pathname: "/",
        host: mainHost,
        forcedTheme: null,
        cookieTheme: "dark",
        prefersLight: true,
      }),
    ).toBe("dark");
    expect(
      resolveLandingThemeFromInputs({
        pathname: "/",
        host: mainHost,
        forcedTheme: null,
        cookieTheme: "light",
        prefersLight: false,
      }),
    ).toBe("light");
  });

  it("recognizes Vercel preview aliases for both projects", () => {
    expect(isEsiPreviewHost("esi-test-git-staging-turksonnanaabaa-3361s-projects.vercel.app")).toBe(true);
    expect(isEsiPreviewHost("esi-main-git-main-turksonnanaabaa-3361s-projects.vercel.app")).toBe(true);
    expect(hostFollowsOs("esi-main-git-main-turksonnanaabaa-3361s-projects.vercel.app")).toBe(true);
  });

  it("lets product pages follow OS preference on tryesi.com", () => {
    expect(resolveEsiTheme(null, "/product/echo", true, mainHost)).toBe("light");
    expect(resolveEsiTheme(null, "/product/mist", false, "esi-test.vercel.app")).toBe("dark");
  });
});
