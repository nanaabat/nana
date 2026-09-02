/**
 * Mirror of lib/ooo/format-vault-display-title.ts for Echo Desk renderer.
 * Keep in sync when changing disambiguation rules.
 */

const UNTITLED_VAULT_LABEL = "Untitled vault";

const PLACEHOLDER_TITLES = new Set([
  "untitled vault",
  "untitled",
  "rhino vault",
  "rhino-vault",
  "rhino-session",
]);

export function isUntitledVaultTitle(title) {
  const raw = String(title || "").trim();
  if (!raw) return true;
  return PLACEHOLDER_TITLES.has(raw.toLowerCase());
}

export function shortVaultDisambiguator(input = {}) {
  const canonical = String(input.canonicalVaultId || input.vault_id || "").trim();
  if (canonical.startsWith("proj_") && canonical.length > 10) {
    return canonical.slice(-6).toUpperCase();
  }
  const id = String(input.projectId || input.id || input.vault_id || "").replace(/-/g, "");
  if (id.length >= 8) return id.slice(0, 8).toLowerCase();
  if (id.length > 0) return id.slice(-6).toLowerCase();
  return "??????";
}

function displayBaseTitle(title) {
  return isUntitledVaultTitle(title) ? UNTITLED_VAULT_LABEL : String(title || "").trim();
}

export function vaultDisplayTitleDuplicateKeys(items) {
  const counts = new Map();
  for (const item of items) {
    const key = displayBaseTitle(item.title).toLowerCase();
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return new Set(
    [...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key),
  );
}

export function formatVaultDisplayTitle(input = {}) {
  const base = displayBaseTitle(input.title);
  const needsTag =
    (input.showIdWhenUntitled !== false && isUntitledVaultTitle(input.title)) ||
    input.forceDisambiguator === true;
  if (!needsTag) return base;
  const tag = shortVaultDisambiguator(input);
  return `${base} · ${tag}`;
}

export function formatVaultDisplayTitleForListItem(item, duplicateKeys) {
  const base = displayBaseTitle(item.title);
  const key = base.toLowerCase();
  const needsTag = isUntitledVaultTitle(item.title) || duplicateKeys.has(key);
  return formatVaultDisplayTitle({
    title: item.title,
    canonicalVaultId: item.canonical_vault_id || item.canonicalVaultId,
    vaultId: item.vault_id,
    projectId: item.id || item.projectId,
    showIdWhenUntitled: needsTag,
    forceDisambiguator: needsTag && !isUntitledVaultTitle(item.title),
  });
}
