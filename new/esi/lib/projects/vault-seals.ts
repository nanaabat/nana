export type VaultSealDay = { date: string; count: number };
export type VaultSealSummary = { seal_count?: number; seal_days?: VaultSealDay[] };

/** Older API responses can supply the legacy commit total until refreshed. */
export function vaultSealCount(project: VaultSealSummary & { state_count?: number | null }): number {
  const n = Number(project.seal_count ?? project.state_count ?? 0);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

export function summarizeVaultSeals(rows: { id: string; createdAt: string }[]): Required<VaultSealSummary> {
  const seen = new Set<string>();
  const days = new Map<string, number>();
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const time = Date.parse(row.createdAt);
    if (!Number.isFinite(time)) continue;
    const day = new Date(time).toISOString().slice(0, 10);
    days.set(day, (days.get(day) ?? 0) + 1);
  }
  return { seal_count: seen.size, seal_days: [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count })) };
}
