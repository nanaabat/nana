/**
 * Canonical public vault details URL (username context).
 * Public vaults open the read-only Time Machine page; private/member vaults stay on desk.
 */

export function publicVaultDetailsHref(input: {
  handle: string | null | undefined;
  vaultId: string;
  visibility?: string | null;
}): string {
  const id = String(input.vaultId || "").trim();
  const handle = String(input.handle || "")
    .trim()
    .replace(/^@/, "");
  const vis = String(input.visibility || "").trim().toLowerCase();
  if (id && handle && vis === "public") {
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
