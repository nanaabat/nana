import { ESI_VAULT_WEB_URL } from "@/lib/config/public-hosts";
import { vaultverseProfilePath } from "@/lib/vaultverse/profile-href";

/** Public @handle shown on Douding and Douds connect rows in the marketing menu. */
export const DOUD_CONNECT_HANDLE = "doud";

/** Doud on Douding (tryesi.com / ii.tryesi.com public profile). */
export const DOUD_II1_CONNECT_PROFILE_PATH = `/u/${DOUD_CONNECT_HANDLE}`;

export function doudVaultConnectProfilePathOnVaultHost(): string {
  return vaultverseProfilePath(DOUD_CONNECT_HANDLE);
}

/** Doud on Douds (vault.tryesi.com phone home). */
export function doudVaultConnectProfileHref(): string {
  return `${ESI_VAULT_WEB_URL}${doudVaultConnectProfilePathOnVaultHost()}`;
}

export type MarketingConnectProfileSurface = "douding" | "douds";

/**
 * Marketing Connect menu: signed-in visitors open the profile; guests sign in first
 * with `next` back to the same public profile surface.
 */
export function marketingConnectProfileHref(
  surface: MarketingConnectProfileSurface,
  hasSession: boolean,
): string {
  if (surface === "douding") {
    const dest = DOUD_II1_CONNECT_PROFILE_PATH;
    if (hasSession) return dest;
    return `/login?${new URLSearchParams({ next: dest }).toString()}`;
  }

  const vaultProfilePath = doudVaultConnectProfilePathOnVaultHost();
  if (hasSession) {
    return doudVaultConnectProfileHref();
  }
  return `${ESI_VAULT_WEB_URL}/login?${new URLSearchParams({ next: vaultProfilePath }).toString()}`;
}

export function isMarketingConnectExternalHref(href: string): boolean {
  return href.startsWith("http://") || href.startsWith("https://");
}
