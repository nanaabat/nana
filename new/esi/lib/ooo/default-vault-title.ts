/** Placeholder until the user names the vault or saves a meaningful .3dm filename. */
export function defaultVaultTitle(name?: string | null): string {
  const raw = name?.trim();
  if (!raw) return "Untitled vault";
  const lower = raw.toLowerCase();
  if (lower === "rhino vault" || lower === "rhino-vault" || lower === "rhino-session") {
    return "Untitled vault";
  }
  const stem = raw.replace(/\.(3dm|rvt|dwg)$/i, "").trim();
  return stem.length > 0 ? stem.slice(0, 120) : "Untitled vault";
}
