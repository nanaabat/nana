import type { Metadata } from "next";
import { isDoudMarketingHost, isNanaAbaTurksonHost } from "@/lib/config/public-hosts";

/**
 * Tight crops of the Doud header posters.
 * Dark tabs use /doud-film/poster.png. Light tabs use poster-light.png.
 * The ghost is not masked into a circle.
 */
export const DOUD_TAB_ICON_DARK = "/brand/doud-tab-dark.png";
export const DOUD_TAB_ICON_LIGHT = "/brand/doud-tab-light.png";

/** ESI mark already shipped. ii, vault, and legacy keep this set. */
export const ESI_TAB_ICONS: NonNullable<Metadata["icons"]> = {
  icon: [
    { url: "/favicon.ico", sizes: "48x48" },
    { url: "/favicon.svg", type: "image/svg+xml" },
  ],
  apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
};

export const NANA_ARCHIVE_TAB_ICON = "/nana-archive-mark.svg";

export function tabIconsForHost(host: string | null | undefined): Metadata["icons"] {
  if (isNanaAbaTurksonHost(host)) {
    return { icon: [{ url: NANA_ARCHIVE_TAB_ICON, type: "image/svg+xml" }] };
  }
  if (!isDoudMarketingHost(host)) return ESI_TAB_ICONS;
  return {
    icon: [
      {
        url: DOUD_TAB_ICON_DARK,
        type: "image/png",
        sizes: "192x192",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: DOUD_TAB_ICON_LIGHT,
        type: "image/png",
        sizes: "192x192",
        media: "(prefers-color-scheme: light)",
      },
    ],
    apple: [
      {
        url: DOUD_TAB_ICON_DARK,
        sizes: "192x192",
        type: "image/png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: DOUD_TAB_ICON_LIGHT,
        sizes: "192x192",
        type: "image/png",
        media: "(prefers-color-scheme: light)",
      },
    ],
  };
}

export function resolveDoudFaviconTheme(
  cookieTheme: string | null | undefined,
  prefersLight: boolean | null,
): "light" | "dark" | null {
  if (cookieTheme === "light" || cookieTheme === "dark") return cookieTheme;
  if (prefersLight === true) return "light";
  if (prefersLight === false) return "dark";
  return null;
}

/**
 * Host-specific file for /favicon.ico and /favicon.svg.
 * Null keeps the static ESI files (esixvv, ii, vault, legacy, and every other host).
 * An unknown theme on wedoudin uses the dark poster.
 */
export function doudWellKnownIconPath(
  host: string | null | undefined,
  theme: "light" | "dark" | null,
): string | null {
  if (!isDoudMarketingHost(host)) return null;
  return theme === "light" ? DOUD_TAB_ICON_LIGHT : DOUD_TAB_ICON_DARK;
}
