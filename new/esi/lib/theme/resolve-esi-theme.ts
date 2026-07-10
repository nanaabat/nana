import { ESI_OS_FOLLOW_HOSTS } from "@/lib/config/public-hosts";

export type EsiTheme = "light" | "dark";

/** Public marketing routes that stay light on production (not product chronicle). */
export function isMarketingLightRoute(pathname: string): boolean {
  return (
    pathname === "/" ||
    /^\/(join|join-beta|careers|changelog|time-travel|legal|beta|beta-leads|lead)(\/|$)/.test(
      pathname,
    )
  );
}

/** Product story pages ink field; always dark for contrast. */
export function isProductChronicleRoute(pathname: string): boolean {
  return /^\/product(\/|$)/.test(pathname);
}

/**
 * Hosts where the landing follows the OS light/dark preference (AbaLanding).
 * Single source of truth also injected into the pre-paint theme bootstrap
 * script in app/layout.tsx, so keep this list authoritative.
 */
export const OS_FOLLOW_HOSTS: readonly string[] = [...ESI_OS_FOLLOW_HOSTS];

/** Vercel preview aliases for esi-test / esi-main Git deployments. */
export function isEsiPreviewHost(host: string): boolean {
  return host.startsWith("esi-test-git-") || host.startsWith("esi-main-git-");
}

/**
 * True for hosts where the landing should follow the OS preference: explicit
 * OS_FOLLOW_HOSTS plus Vercel preview aliases (esi-*-git-<branch>-<team>.vercel.app).
 */
export function hostFollowsOs(host?: string): boolean {
  if (!host) return false;
  if (OS_FOLLOW_HOSTS.includes(host)) return true;
  return isEsiPreviewHost(host);
}

/** Production marketing stays light; OS-follow hosts use OS or ?esi-theme=. */
export function isMarketingLightLocked(host?: string): boolean {
  if (hostFollowsOs(host)) return false;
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
  if (isProductChronicleRoute(pathname)) return "dark";
  if (isMarketingLightRoute(pathname) && isMarketingLightLocked(host)) return "light";
  return prefersLight ? "light" : "dark";
}
