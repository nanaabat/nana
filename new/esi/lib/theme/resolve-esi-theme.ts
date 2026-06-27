export type EsiTheme = "light" | "dark";

/** Public marketing routes that ship light-only on production (esi-main). */
export function isMarketingLightRoute(pathname: string): boolean {
  return pathname === "/" || /^\/(join|changelog|time-travel)(\/|$)/.test(pathname);
}

/**
 * Hosts where the landing follows the OS light/dark preference instead of being
 * locked to light. Single source of truth — also injected into the pre-paint
 * theme bootstrap script in app/layout.tsx, so keep this list authoritative.
 *
 * esi-test.vercel.app is included so the dark + light landings can both be
 * verified on the test deployment before main is touched.
 */
export const OS_FOLLOW_HOSTS = ["localhost", "127.0.0.1", "esi-test.vercel.app"];

/**
 * True for hosts where the landing should follow the OS preference: the
 * explicit OS_FOLLOW_HOSTS plus Vercel preview aliases of the esi-test project
 * (e.g. esi-test-git-<branch>-<team>.vercel.app). Production (esi-main / the
 * real domain) is intentionally excluded so marketing stays light there.
 */
export function hostFollowsOs(host?: string): boolean {
  if (!host) return false;
  if (OS_FOLLOW_HOSTS.includes(host)) return true;
  return host.startsWith("esi-test-git-");
}

/** Production marketing stays light; OS-follow hosts use OS or ?esi-theme=. */
export function isMarketingLightLocked(host?: string): boolean {
  if (hostFollowsOs(host)) return false;
  if (process.env.NODE_ENV === "development") return false;
  return true;
}

/**
 * Theme resolver. Only the landing root ("/") may render dark — the dark "ABA"
 * landing lives there. Every other route (the app, other marketing pages) has
 * no dark styles and must stay light, regardless of OS or ?esi-theme=.
 */
export function resolveEsiTheme(
  forced: string | null,
  pathname: string,
  prefersLight: boolean,
  host?: string,
): EsiTheme {
  if (pathname !== "/") return "light";
  if (forced === "light" || forced === "dark") return forced;
  if (hostFollowsOs(host)) return prefersLight ? "light" : "dark";
  return "light";
}
