export type EsiTheme = "light" | "dark";

/** Public marketing routes that ship light-only on production (esi-main). */
export function isMarketingLightRoute(pathname: string): boolean {
  return pathname === "/" || /^\/(join|changelog|time-travel)(\/|$)/.test(pathname);
}

/** Production marketing stays light; localhost / dev follows OS or ?esi-theme=. */
export function isMarketingLightLocked(host?: string): boolean {
  if (host === "localhost" || host === "127.0.0.1") return false;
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
