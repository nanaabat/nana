export type EsiTheme = "light" | "dark";

/** Public marketing routes — always light on esi-main until a manual dark build ships. */
export function isMarketingLightRoute(pathname: string): boolean {
  return pathname === "/" || /^\/(join|changelog|time-travel)(\/|$)/.test(pathname);
}

export function resolveEsiTheme(
  forced: string | null,
  pathname: string,
  prefersLight: boolean,
): EsiTheme {
  if (forced === "light" || forced === "dark") return forced;
  if (isMarketingLightRoute(pathname)) return "light";
  return prefersLight ? "light" : "dark";
}
