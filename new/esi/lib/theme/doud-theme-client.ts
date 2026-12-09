/**
 * Theme names for the browser. This file has no tryesi or esixvv host list.
 * Doud pages use the doud-theme cookie and data-doud-theme.
 * The old esi-theme cookie is read only when doud-theme is missing.
 */

export type SiteTheme = "light" | "dark";

export const DOUD_THEME_COOKIE = "doud-theme";
export const LEGACY_THEME_COOKIE = "esi-theme";

const DOUD_OS_HOSTS = new Set(["wedoudin.com", "www.wedoudin.com"]);

export function isDoudThemeHost(host: string | null | undefined): boolean {
  if (!host) return false;
  return DOUD_OS_HOSTS.has(host.split(":")[0].toLowerCase());
}

export function readCookieValue(name: string): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : "";
}

/** Saved theme. On Doud, doud-theme wins and esi-theme is the one-time legacy read. */
export function readSavedTheme(host: string): SiteTheme | null {
  const primary = isDoudThemeHost(host) ? DOUD_THEME_COOKIE : LEGACY_THEME_COOKIE;
  const first = readCookieValue(primary);
  if (first === "light" || first === "dark") return first;
  if (primary === DOUD_THEME_COOKIE) {
    const legacy = readCookieValue(LEGACY_THEME_COOKIE);
    if (legacy === "light" || legacy === "dark") return legacy;
  }
  return null;
}

export function themeQueryValue(host: string): string | null {
  const params = new URLSearchParams(window.location.search);
  const names = isDoudThemeHost(host) ? ["doud-theme", "esi-theme"] : ["esi-theme"];
  for (const name of names) {
    const value = params.get(name);
    if (value === "light" || value === "dark") return value;
  }
  return null;
}

export function writeThemeCookie(host: string, theme: SiteTheme) {
  const name = isDoudThemeHost(host) ? DOUD_THEME_COOKIE : LEGACY_THEME_COOKIE;
  document.cookie = `${name}=${theme}; path=/; max-age=31536000; SameSite=Lax`;
}

export function applyThemeAttribute(host: string, theme: SiteTheme) {
  const root = document.documentElement;
  root.style.colorScheme = theme;
  if (isDoudThemeHost(host)) {
    root.dataset.doudTheme = theme;
    delete root.dataset.esiTheme;
    return;
  }
  root.dataset.esiTheme = theme;
}

export function readAppliedTheme(): SiteTheme {
  const root = document.documentElement;
  if (root.dataset.doudTheme === "dark" || root.dataset.esiTheme === "dark") return "dark";
  return "light";
}
