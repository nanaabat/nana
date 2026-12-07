import { isDoudMarketingHost } from "@/lib/config/public-hosts";
import {
  hostFollowsOs,
  isMarketingLightRoute,
  resolveEsiTheme,
  type EsiTheme,
} from "@/lib/theme/resolve-esi-theme";

export const THEME_COOKIE = "esi-theme";
export const DOUD_THEME_COOKIE = "doud-theme";

/** Cookie written for this host. Doud no longer writes esi-theme. */
export function themeCookieForHost(host?: string | null): string {
  return isDoudMarketingHost(host) ? DOUD_THEME_COOKIE : THEME_COOKIE;
}

/**
 * Theme already saved for this host.
 * Doud reads doud-theme, then the old esi-theme cookie once so a returning visitor keeps it.
 */
export function savedThemeFromCookies(
  host: string | null | undefined,
  read: (name: string) => string | null | undefined,
): string | null {
  const primary = read(themeCookieForHost(host));
  if (primary === "light" || primary === "dark") return primary;
  if (isDoudMarketingHost(host)) {
    const legacy = read(THEME_COOKIE);
    if (legacy === "light" || legacy === "dark") return legacy;
  }
  return null;
}

export function prefersLightFromClientHint(hint: string | null): boolean | null {
  if (hint === "light") return true;
  if (hint === "dark") return false;
  return null;
}

/** Shared landing theme resolution for middleware + the home page server render. */
export function resolveLandingThemeFromInputs(opts: {
  pathname: string;
  host: string;
  forcedTheme: string | null;
  cookieTheme: string | null;
  prefersLight: boolean | null;
}): EsiTheme {
  if (opts.forcedTheme === "light" || opts.forcedTheme === "dark") {
    return opts.forcedTheme;
  }

  if (opts.cookieTheme === "light" || opts.cookieTheme === "dark") {
    return opts.cookieTheme;
  }

  if (opts.prefersLight !== null) {
    return resolveEsiTheme(null, opts.pathname, opts.prefersLight, opts.host);
  }

  // OS-follow hosts without a client hint yet: light SSR shell; client bootstrap
  // sets the cookie and triggers a refresh when the OS preference is dark.
  if (hostFollowsOs(opts.host) && isMarketingLightRoute(opts.pathname)) {
    return "light";
  }

  return resolveEsiTheme(null, opts.pathname, true, opts.host);
}

export async function getServerLandingTheme(
  forcedFromSearch: string | null,
): Promise<EsiTheme> {
  const { cookies, headers } = await import("next/headers");
  const h = await headers();
  const cookieStore = await cookies();

  const middlewareTheme = h.get("x-esi-theme");
  if (middlewareTheme === "light" || middlewareTheme === "dark") {
    return middlewareTheme;
  }

  const host = (h.get("host") ?? "").split(":")[0];

  return resolveLandingThemeFromInputs({
    pathname: "/",
    host,
    forcedTheme: forcedFromSearch,
    cookieTheme: savedThemeFromCookies(host, (name) => cookieStore.get(name)?.value ?? null),
    prefersLight: prefersLightFromClientHint(h.get("sec-ch-prefers-color-scheme")),
  });
}
