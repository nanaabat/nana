/** Public @handle shown on II.I and Vault connect rows in the Doud menu. */
export const DOUD_CONNECT_HANDLE = "doud";

/**
 * The only tryesi links a wedoudin visitor may open:
 * Doud's own II.I and Vault accounts, shown as @doud.
 */
export const DOUD_II1_CONNECT_HREF = "https://ii.tryesi.com/u/doud";
export const DOUD_VAULT_CONNECT_HREF = "https://vault.tryesi.com/u/doud";

/** Doud on II.I. Relative path when already on that host. */
export const DOUD_II1_CONNECT_PROFILE_PATH = `/u/${DOUD_CONNECT_HANDLE}`;

export function doudVaultConnectProfilePathOnVaultHost(): string {
  return `/u/${DOUD_CONNECT_HANDLE}`;
}

/** Doud on Vault. */
export function doudVaultConnectProfileHref(): string {
  return DOUD_VAULT_CONNECT_HREF;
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

  return DOUD_VAULT_CONNECT_HREF;
}

export function isMarketingConnectExternalHref(href: string): boolean {
  return href.startsWith("http://") || href.startsWith("https://");
}
