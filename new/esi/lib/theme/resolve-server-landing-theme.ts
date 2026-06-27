import {
  hostFollowsOs,
  isMarketingLightRoute,
  resolveEsiTheme,
  type EsiTheme,
} from "@/lib/theme/resolve-esi-theme";

export const THEME_COOKIE = "esi-theme";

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

  const osFollowsLanding =
    hostFollowsOs(opts.host) && isMarketingLightRoute(opts.pathname);

  // On esi-test / localhost, OS preference picks the landing design — not a
  // stale cookie left over from dark-mode testing.
  if (osFollowsLanding) {
    if (opts.prefersLight !== null) {
      return opts.prefersLight ? "light" : "dark";
    }
    return "light";
  }

  if (opts.cookieTheme === "light" || opts.cookieTheme === "dark") {
    return opts.cookieTheme;
  }

  if (opts.prefersLight !== null) {
    return resolveEsiTheme(null, opts.pathname, opts.prefersLight, opts.host);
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
    cookieTheme: cookieStore.get(THEME_COOKIE)?.value ?? null,
    prefersLight: prefersLightFromClientHint(h.get("sec-ch-prefers-color-scheme")),
  });
}
