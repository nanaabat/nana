/**
 * Profile and vault entry URLs split by product surface.
 * Vaultverse / Vous / Verse → vault.tryesi.com profiles.
 * II.I social → ii.tryesi.com profiles.
 * Vault content opened from II.I jumps into the Vault host.
 */

import {
  ESI_II1_WEB_URL,
  ESI_VAULT_WEB_URL,
  isIi1ProductHost,
  isVaultProductHost,
} from "@/lib/config/public-hosts";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";

export function vaultverseProfileHref(handle: string | null | undefined): string {
  const h = String(handle || "")
    .trim()
    .replace(/^@/, "");
  if (!h) return `${ESI_VAULT_WEB_URL}/projects?tab=vaurs`;
  return `${ESI_VAULT_WEB_URL}/u/${encodeURIComponent(h)}`;
}

export function ii1ProfileHref(handle: string | null | undefined): string {
  const h = String(handle || "")
    .trim()
    .replace(/^@/, "");
  if (!h) return `${ESI_II1_WEB_URL}/explore`;
  return `${ESI_II1_WEB_URL}/u/${encodeURIComponent(h)}`;
}

/** Relative profile path when already on the matching product host. */
export function vaultverseProfilePath(handle: string | null | undefined): string {
  const h = String(handle || "")
    .trim()
    .replace(/^@/, "");
  if (!h) return "/projects?tab=vaurs";
  return `/u/${encodeURIComponent(h)}`;
}

/**
 * Username click on Vaultverse / Verse / Trace / public vault chrome.
 * Absolute when not already on the vault host so II.I never swallows the profile.
 */
export function vaultversePersonHref(
  handle: string | null | undefined,
  host?: string | null,
): string {
  if (isVaultProductHost(host)) return vaultverseProfilePath(handle);
  return vaultverseProfileHref(handle);
}

/** Username click on II.I social surfaces. */
export function ii1PersonHref(handle: string | null | undefined, host?: string | null): string {
  const h = String(handle || "")
    .trim()
    .replace(/^@/, "");
  if (!h) return isIi1ProductHost(host) ? "/explore" : `${ESI_II1_WEB_URL}/explore`;
  if (isIi1ProductHost(host)) return `/u/${encodeURIComponent(h)}`;
  return ii1ProfileHref(h);
}

/** Open a public vault from II.I into Vaultverse phone home host. */
export function vaultverseVaultEntryHref(input: {
  handle: string | null | undefined;
  vaultId: string;
  slug?: string | null;
  visibility?: string | null;
  host?: string | null;
}): string {
  const path = publicVaultDetailsHref({
    handle: input.handle,
    vaultId: input.vaultId,
    slug: input.slug,
    visibility: input.visibility ?? "public",
  });
  if (isVaultProductHost(input.host)) return path;
  if (path.startsWith("http")) return path;
  return `${ESI_VAULT_WEB_URL}${path}`;
}

export function vaultverseVousHref(host?: string | null): string {
  if (isVaultProductHost(host)) return "/projects?tab=vaultverse";
  return `${ESI_VAULT_WEB_URL}/projects?tab=vaultverse`;
}
