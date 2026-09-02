/**
 * Cross-surface vault title display (web, Desk, Chronicle lists).
 * Canonical storage title may stay "Untitled vault"; lists add a short id disambiguator.
 */

import { VAULT_SHEET_COPY } from "@/lib/ooo/vault-sheet";

export const UNTITLED_VAULT_LABEL = VAULT_SHEET_COPY.untitledVault;

const PLACEHOLDER_TITLES = new Set([
  "untitled vault",
  "untitled",
  "rhino vault",
  "rhino-vault",
  "rhino-session",
]);

export function isUntitledVaultTitle(title: string | null | undefined): boolean {
  const raw = String(title || "").trim();
  if (!raw) return true;
  return PLACEHOLDER_TITLES.has(raw.toLowerCase());
}

/** Short tag for list disambiguation (Rhino ShortVaultId style for proj_*). */
export function shortVaultDisambiguator(input: {
  canonicalVaultId?: string | null;
  vaultId?: string | null;
  projectId?: string | null;
}): string {
  const canonical = String(input.canonicalVaultId || input.vaultId || "").trim();
  if (canonical.startsWith("proj_") && canonical.length > 10) {
    return canonical.slice(-6).toUpperCase();
  }
  const id = String(input.projectId || input.vaultId || "").replace(/-/g, "");
  if (id.length >= 8) return id.slice(0, 8).toLowerCase();
  if (id.length > 0) return id.slice(-6).toLowerCase();
  return "??????";
}

export type VaultDisplayListItem = {
  title?: string | null;
  canonical_vault_id?: string | null;
  canonicalVaultId?: string | null;
  vault_id?: string | null;
  id?: string | null;
  projectId?: string | null;
};

function displayBaseTitle(title: string | null | undefined): string {
  return isUntitledVaultTitle(title) ? UNTITLED_VAULT_LABEL : String(title || "").trim();
}

/** Keys (lowercase base title) that appear more than once in a list. */
export function vaultDisplayTitleDuplicateKeys(items: VaultDisplayListItem[]): Set<string> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = displayBaseTitle(item.title).toLowerCase();
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return new Set(
    [...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key),
  );
}

export function formatVaultDisplayTitle(input: {
  title?: string | null;
  canonicalVaultId?: string | null;
  vaultId?: string | null;
  projectId?: string | null;
  /** Append short id when title is untitled (default true). */
  showIdWhenUntitled?: boolean;
  /** Force suffix even for named vaults (duplicate list titles). */
  forceDisambiguator?: boolean;
}): string {
  const base = displayBaseTitle(input.title);
  const needsTag =
    (input.showIdWhenUntitled !== false && isUntitledVaultTitle(input.title)) ||
    input.forceDisambiguator === true;
  if (!needsTag) return base;
  const tag = shortVaultDisambiguator(input);
  return `${base} · ${tag}`;
}

export function formatVaultDisplayTitleForListItem(
  item: VaultDisplayListItem,
  duplicateKeys: Set<string>,
): string {
  const base = displayBaseTitle(item.title);
  const key = base.toLowerCase();
  const needsTag = isUntitledVaultTitle(item.title) || duplicateKeys.has(key);
  return formatVaultDisplayTitle({
    title: item.title,
    canonicalVaultId: item.canonical_vault_id ?? item.canonicalVaultId,
    vaultId: item.vault_id,
    projectId: item.id ?? item.projectId,
    showIdWhenUntitled: needsTag,
    forceDisambiguator: needsTag && !isUntitledVaultTitle(item.title),
  });
}
