/**
 * Canonical public vault URLs (GitHub-style username / vault-slug).
 * Public + unlisted vaults use the profile path; private/member vaults stay on desk.
 */

/** Path segments under `/u/{handle}/` that are not vault slugs. */
export const RESERVED_VAULT_PATH_SLUGS = new Set(["vaults"]);

export function isReservedVaultPathSlug(slug: string | null | undefined): boolean {
  const s = String(slug || "")
    .trim()
    .toLowerCase();
  return Boolean(s) && RESERVED_VAULT_PATH_SLUGS.has(s);
}

export function publicVaultDetailsHref(input: {
  handle: string | null | undefined;
  vaultId: string;
  slug?: string | null;
  visibility?: string | null;
}): string {
  const id = String(input.vaultId || "").trim();
  const handle = String(input.handle || "")
    .trim()
    .replace(/^@/, "");
  const slug = String(input.slug || "")
    .trim()
    .toLowerCase();
  const vis = String(input.visibility || "")
    .trim()
    .toLowerCase();
  const linkOpen = vis === "public" || vis === "unlisted";
  if (id && handle && linkOpen) {
    if (slug && !isReservedVaultPathSlug(slug)) {
      return `/u/${encodeURIComponent(handle)}/${encodeURIComponent(slug)}`;
    }
    // Legacy fallback while slug is missing or reserved.
    return `/u/${encodeURIComponent(handle)}/vaults/${encodeURIComponent(id)}`;
  }
  if (!id) return "/projects";
  return `/projects/${encodeURIComponent(id)}?tab=sheets`;
}

/** Member desk for the same vault (Sheets-first, Settings / People / Fold). */
export function memberVaultDeskHref(vaultId: string): string {
  const id = String(vaultId || "").trim();
  if (!id) return "/projects";
  return `/projects/${encodeURIComponent(id)}?tab=sheets`;
}

/**
 * Human-readable vault path for sidebar About panel.
 * Never exposes raw `/projects/{uuid}`; prefers `/u/{handle}/{slug}` or `@handle / slug`.
 */
export function vaultSidebarDisplayPath(input: {
  handle: string | null | undefined;
  slug?: string | null;
  title?: string | null;
}): string {
  const handle = String(input.handle || "")
    .trim()
    .replace(/^@/, "");
  const slug = String(input.slug || "")
    .trim()
    .toLowerCase();
  const title = String(input.title || "").trim();
  if (handle && slug && !isReservedVaultPathSlug(slug)) {
    return `/u/${encodeURIComponent(handle)}/${encodeURIComponent(slug)}`;
  }
  if (handle && title) {
    return `@${handle} / ${title}`;
  }
  if (handle) return `@${handle}`;
  if (title) return title;
  return "Vault";
}
