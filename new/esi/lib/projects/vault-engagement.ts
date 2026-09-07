/**
 * Vous / Verse engagement ranking + world categories.
 * Love uses project_stars (star_count). Trace / share are vault-native counters.
 */

export const VAULT_WORLD_IDS = [
  "entertainment",
  "engineering",
  "robotics",
  "gaming",
] as const;

export type VaultWorldId = (typeof VAULT_WORLD_IDS)[number];

export const VAULT_WORLD_LABELS: Record<VaultWorldId, string> = {
  entertainment: "Entertainment",
  engineering: "Engineering",
  robotics: "Robotics",
  gaming: "Gaming",
};

/** Legacy DB values mapped into the current Vous pile (Fashion / Sports removed). */
const VAULT_WORLD_ALIASES: Record<string, VaultWorldId> = {
  industrial: "engineering",
  fashion: "entertainment",
  sports: "entertainment",
  sports_car: "entertainment",
  sportscar: "entertainment",
  "sports-car": "entertainment",
  cars: "entertainment",
  games: "gaming",
  game: "gaming",
};

export function normalizeVaultWorld(
  raw: string | null | undefined,
): VaultWorldId | null {
  const v = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  if ((VAULT_WORLD_IDS as readonly string[]).includes(v)) return v as VaultWorldId;
  return VAULT_WORLD_ALIASES[v] ?? null;
}

export type VaultEngagementInputs = {
  star_count?: number | null;
  fork_count?: number | null;
  trace_count?: number | null;
  share_count?: number | null;
  public_page_visits?: number | null;
  state_count?: number | null;
  last_state_at?: string | null;
  updated_at?: string | null;
};

/** Hours since last activity (for velocity / trending decay). */
export function vaultRecencyHours(input: {
  last_state_at?: string | null;
  updated_at?: string | null;
  nowMs?: number;
}): number {
  const stamp = String(input.last_state_at || input.updated_at || "").trim();
  if (!stamp) return 24 * 30;
  const t = Date.parse(stamp);
  if (!Number.isFinite(t)) return 24 * 30;
  const now = input.nowMs ?? Date.now();
  return Math.max(0, (now - t) / (1000 * 60 * 60));
}

/**
 * Base engagement: Trace + Love weigh heaviest (built-world signal).
 * Visits and Seal depth fill discovery without drowning social velocity.
 */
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

/**
 * Trending "lit" score: engagement / (hours+2)^0.55 (TikTok/X-style velocity).
 * Fresh vaults with modest love beat stale high-visit vaults.
 */
export function vaultTrendingScore(input: VaultEngagementInputs, nowMs?: number): number {
  const base = vaultEngagementScore(input);
  const hours = vaultRecencyHours({ ...input, nowMs });
  return base / Math.pow(hours + 2, 0.55);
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

/** Trending sort: velocity first so the pile feels lit. */
export function rankVaultsByTrending<
  T extends VaultEngagementInputs & {
    id: string;
    last_state_at?: string | null;
    updated_at?: string | null;
  },
>(rows: T[], nowMs?: number): T[] {
  return [...rows].sort((a, b) => {
    const scoreDiff = vaultTrendingScore(b, nowMs) - vaultTrendingScore(a, nowMs);
    if (Math.abs(scoreDiff) > 1e-9) return scoreDiff;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Explore / discovery: light shuffle of mid-tier engagement so the pile is not
 * identical to Trending (Pinterest-style related discovery).
 */
export function rankVaultsForExplore<
  T extends VaultEngagementInputs & {
    id: string;
    last_state_at?: string | null;
    updated_at?: string | null;
  },
>(rows: T[]): T[] {
  const ranked = rankVaultsByEngagement(rows);
  if (ranked.length < 4) return ranked;
  const head = ranked.slice(0, 2);
  const mid = ranked.slice(2, Math.min(ranked.length, 18));
  const rest = ranked.slice(Math.min(ranked.length, 18));
  // Deterministic "mix": alternate mid vaults by id parity for diversity.
  const even = mid.filter((_, i) => i % 2 === 0);
  const odd = mid.filter((_, i) => i % 2 === 1);
  return [...head, ...odd, ...even, ...rest];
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

/** Search relevance: title/handle match boost + engagement + recency (IG/Pinterest mix). */
export function vaultSearchScore(
  input: VaultEngagementInputs & {
    title?: string | null;
    slug?: string | null;
    owner_handle?: string | null;
  },
  query: string,
): number {
  const q = query.replace(/^@+/, "").trim().toLowerCase();
  if (!q) return vaultTrendingScore(input);
  const title = String(input.title || "").toLowerCase();
  const slug = String(input.slug || "").toLowerCase();
  const handle = String(input.owner_handle || "").toLowerCase();
  let boost = 0;
  if (handle === q || title === q || slug === q) boost += 120;
  else if (handle.startsWith(q) || title.startsWith(q) || slug.startsWith(q)) boost += 70;
  else if (handle.includes(q) || title.includes(q) || slug.includes(q)) boost += 35;
  return boost + vaultTrendingScore(input) * 1.15;
}

export function rankVaultsForSearch<
  T extends VaultEngagementInputs & {
    id: string;
    title?: string | null;
    slug?: string | null;
    owner_handle?: string | null;
    last_state_at?: string | null;
    updated_at?: string | null;
  },
>(rows: T[], query: string): T[] {
  return [...rows].sort((a, b) => {
    const diff = vaultSearchScore(b, query) - vaultSearchScore(a, query);
    if (Math.abs(diff) > 1e-9) return diff;
    return a.id.localeCompare(b.id);
  });
}
