/**
 * Vaultverse / Verse engagement ranking + world categories.
 * Love uses project_stars (star_count). Trace / share are vault-native counters.
 */

export const VAULT_WORLD_IDS = [
  "entertainment",
  "fashion",
  "industrial",
  "engineering",
] as const;

export type VaultWorldId = (typeof VAULT_WORLD_IDS)[number];

export const VAULT_WORLD_LABELS: Record<VaultWorldId, string> = {
  entertainment: "Entertainment",
  fashion: "Fashion",
  industrial: "Industrial",
  engineering: "Engineering",
};

export function normalizeVaultWorld(
  raw: string | null | undefined,
): VaultWorldId | null {
  const v = String(raw || "")
    .trim()
    .toLowerCase();
  if ((VAULT_WORLD_IDS as readonly string[]).includes(v)) return v as VaultWorldId;
  return null;
}

export type VaultEngagementInputs = {
  star_count?: number | null;
  fork_count?: number | null;
  trace_count?: number | null;
  share_count?: number | null;
  public_page_visits?: number | null;
  state_count?: number | null;
};

/** Higher = more trending. Trace and love weigh heaviest for Vaultverse. */
export function vaultEngagementScore(input: VaultEngagementInputs): number {
  const love = Math.max(0, Number(input.star_count || 0));
  const forks = Math.max(0, Number(input.fork_count || 0));
  const traces = Math.max(0, Number(input.trace_count || 0));
  const shares = Math.max(0, Number(input.share_count || 0));
  const visits = Math.max(0, Number(input.public_page_visits || 0));
  const seals = Math.max(0, Number(input.state_count || 0));
  return (
    traces * 5 +
    love * 4 +
    forks * 3 +
    shares * 2 +
    Math.min(visits, 80) * 0.35 +
    Math.min(seals, 40) * 0.25
  );
}

/** Stable sort: engagement desc, then recent activity, then id. */
export function rankVaultsByEngagement<
  T extends VaultEngagementInputs & {
    id: string;
    last_state_at?: string | null;
    updated_at?: string | null;
  },
>(rows: T[]): T[] {
  return [...rows].sort((a, b) => {
    const scoreDiff = vaultEngagementScore(b) - vaultEngagementScore(a);
    if (scoreDiff !== 0) return scoreDiff;
    const ta = String(a.last_state_at || a.updated_at || "");
    const tb = String(b.last_state_at || b.updated_at || "");
    if (ta !== tb) return tb.localeCompare(ta);
    return a.id.localeCompare(b.id);
  });
}

export function filterVaultsByWorld<T extends { vault_world?: string | null }>(
  rows: T[],
  world: VaultWorldId | "all",
): T[] {
  if (world === "all") return rows;
  const exact = rows.filter((r) => normalizeVaultWorld(r.vault_world) === world);
  // Untagged public vaults fill every world so discovery is never empty when vaults exist.
  const untagged = rows.filter((r) => normalizeVaultWorld(r.vault_world) == null);
  const preferred = [...exact, ...untagged.filter((r) => !exact.includes(r))];
  if (preferred.length > 0) return preferred;
  return rows;
}
