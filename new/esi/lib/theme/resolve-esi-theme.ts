import { ESI_OS_FOLLOW_HOSTS } from "@/lib/config/public-hosts";

export type EsiTheme = "light" | "dark";

/** Public marketing routes that stay light on production (OS-follow hosts still respect OS). */
export function isMarketingLightRoute(pathname: string): boolean {
  return (
    pathname === "/" ||
    /^\/(join|joindoudcampus|join-beta|careers|changelog|time-travel|legal|beta|beta-leads|lead|contact-sales|enterprise|docs|product)(\/|$)/.test(
      pathname,
    )
  );
}

/**
 * Hosts where the landing follows the OS light/dark preference (AbaLanding).
 * Single source of truth. Also injected into the pre-paint theme bootstrap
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

/**
 * Public homepage on tryesi.com stays white even when the OS is dark.
 * Other routes, including the signed-in app, still follow the OS.
 * `?esi-theme=` still wins, so localhost can preview dark.
 */
export const TRYESI_HOMEPAGE_WHITE_HOSTS = ["tryesi.com", "www.tryesi.com"] as const;

export function isTryesiHomepageWhiteLocked(host: string | undefined, pathname: string): boolean {
  if (!host || pathname !== "/") return false;
  const bare = host.split(":")[0].toLowerCase();
  return (TRYESI_HOMEPAGE_WHITE_HOSTS as readonly string[]).includes(bare);
}

export function resolveEsiTheme(
  forced: string | null,
  pathname: string,
  prefersLight: boolean,
  host?: string,
): EsiTheme {
  if (forced === "light" || forced === "dark") return forced;
  if (isTryesiHomepageWhiteLocked(host, pathname)) return "light";
  if (isMarketingLightRoute(pathname) && isMarketingLightLocked(host)) return "light";
  return prefersLight ? "light" : "dark";
}
