/**
 * Client-safe pulse for Vaurs: Seal / vault activity as system-of-record days.
 */

export type VaultsPulseDay = { date: string; count: number };

export type VaultsPulseSummary = {
  year: number;
  contributions: number;
  /** 53 weeks × 7 days, levels 0–4 */
  heatmap: number[][];
  /** Rolling seal / record counts for the line chart (oldest → newest). */
  recordSeries: { label: string; value: number }[];
  totalRecords: number;
};

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function clampLevel(n: number): number {
  if (n <= 0) return 0;
  if (n === 1) return 1;
  if (n <= 3) return 2;
  if (n <= 6) return 3;
  return 4;
}

/** Build a Cursor-style year heatmap + record line from vault activity timestamps. */
export function buildVaultsPulseFromProjects(
  projects: Array<{
    created_at?: string | null;
    updated_at?: string | null;
    last_state_at?: string | null;
    state_count?: number | null;
  }>,
  now = new Date(),
): VaultsPulseSummary {
  const year = now.getUTCFullYear();
  const byDay = new Map<string, number>();

  for (const p of projects) {
    const stamps = [p.last_state_at, p.updated_at, p.created_at]
      .map((s) => String(s || "").trim())
      .filter(Boolean);
    for (const s of stamps) {
      const t = Date.parse(s);
      if (!Number.isFinite(t)) continue;
      const d = new Date(t);
      if (d.getUTCFullYear() !== year) continue;
      const key = isoDay(d);
      const weight = Math.max(1, Math.min(4, Number(p.state_count || 1) > 0 ? 1 : 1));
      byDay.set(key, (byDay.get(key) || 0) + weight);
    }
  }

  const start = new Date(Date.UTC(year, 0, 1));
  const startDow = start.getUTCDay(); // 0 Sun
  const mondayOffset = (startDow + 6) % 7;
  const gridStart = new Date(start);
  gridStart.setUTCDate(start.getUTCDate() - mondayOffset);

  const heatmap: number[][] = [];
  let contributions = 0;
  for (let w = 0; w < 53; w++) {
    const week: number[] = [];
    for (let d = 0; d < 7; d++) {
      const cell = new Date(gridStart);
      cell.setUTCDate(gridStart.getUTCDate() + w * 7 + d);
      const key = isoDay(cell);
      const count = cell.getUTCFullYear() === year ? byDay.get(key) || 0 : 0;
      if (count > 0) contributions += 1;
      week.push(clampLevel(count));
    }
    heatmap.push(week);
  }

  const totalRecords = projects.reduce((n, p) => n + Math.max(0, Number(p.state_count || 0)), 0);

  // 12-bucket cumulative record line (SoR for vault models), ending Today.
  const buckets = 12;
  const recordSeries: { label: string; value: number }[] = [];
  const msPerBucket = (365.25 * 24 * 60 * 60 * 1000) / buckets;
  const yearStartMs = Date.UTC(year, 0, 1);
  let running = 0;
  for (let i = 0; i < buckets; i++) {
    const end = yearStartMs + (i + 1) * msPerBucket;
    running = 0;
    for (const p of projects) {
      const t = Date.parse(String(p.last_state_at || p.updated_at || p.created_at || ""));
      if (!Number.isFinite(t) || t > end) continue;
      running += Math.max(0, Number(p.state_count || 0));
    }
    const label =
      i === 0
        ? "Jan"
        : i === buckets - 1
          ? "Today"
          : "";
    recordSeries.push({ label, value: running });
  }
  if (recordSeries.length > 0) {
    recordSeries[0]!.label = recordSeries[0]!.label || "Jan";
    recordSeries[recordSeries.length - 1]!.label = "Today";
  }

  return { year, contributions, heatmap, recordSeries, totalRecords };
}
