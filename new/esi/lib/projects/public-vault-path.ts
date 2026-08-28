/**
 * Detect public vault routes under /u (not bare profile).
 * /u/{handle} → profile; /u/{handle}/{slug} or /u/{handle}/vaults/{id} → vault.
 */

export function isPublicVaultIi1Path(pathname: string | null | undefined): boolean {
  if (!pathname?.startsWith("/u/")) return false;
  const parts = pathname.split("/").filter(Boolean);
  return parts.length >= 3 && parts[0] === "u";
}
