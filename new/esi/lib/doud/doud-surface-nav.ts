/** Public II.I surfaces (user-facing brand, not OOO Chronicle internals). */

import { ESI_VAULT_WEB_URL } from "@/lib/config/public-hosts";

export const DOUD_TRAVEL_PATH = "/explore/discover";
export const DOUD_TRAVEL_LABEL = "Doud Travel";

export const DOUDING_PATH = "/explore";
export const DOUDING_LABEL = "Douding";

/** Vault phone home (vault.tryesi.com), separate from tryesi.com marketing routes. */
export const DOUDS_PATH = ESI_VAULT_WEB_URL;
export const DOUDS_LABEL = "Douds";

export const DOUD_SURFACE_NAV = {
  doudTravel: { path: DOUD_TRAVEL_PATH, label: DOUD_TRAVEL_LABEL },
  douding: { path: DOUDING_PATH, label: DOUDING_LABEL },
  douds: { path: DOUDS_PATH, label: DOUDS_LABEL },
} as const;

export function isDoudSurfaceExternalHref(href: string): boolean {
  return href.startsWith("http://") || href.startsWith("https://");
}
