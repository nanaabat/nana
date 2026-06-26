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

/** Production marketing stays light; OS-follow hosts use OS or ?esi-theme=. */
export function isMarketingLightLocked(host?: string): boolean {
  if (host && OS_FOLLOW_HOSTS.includes(host)) return false;
  if (process.env.NODE_ENV === "development") return false;
  return true;
}

export function resolveEsiTheme(
  forced: string | null,
  pathname: string,
  prefersLight: boolean,
  host?: string,
): EsiTheme {
  if (forced === "light" || forced === "dark") return forced;
  if (isMarketingLightRoute(pathname) && isMarketingLightLocked(host)) return "light";
  return prefersLight ? "light" : "dark";
}
