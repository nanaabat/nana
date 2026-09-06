/**
 * Client-safe pulse for Vaurs: Seal / vault activity as system-of-record days.
 */

export type VaultsPulseDay = { date: string; count: number };

/** One calendar cell in the year grid (for hover tooltips). */
export type VaultsPulseCell = {
  date: string;
  /** Raw activity weight for that day (0 if none). */
  count: number;
  /** Display level 0–4. */
  level: number;
  /** False for padding days outside the selected year. */
  inYear: boolean;
};

export type VaultsPulseSummary = {
  year: number;
  contributions: number;
  /** 53 weeks × 7 days, levels 0–4 */
  heatmap: number[][];
  /** Same grid with date + count for Cursor-style hover. */
  cells: VaultsPulseCell[][];
  /** Rolling seal / record counts for the line chart (oldest → newest). */
  recordSeries: { label: string; value: number }[];
  totalRecords: number;
};

/** Product launch year for Vaurs pulse year switcher. */
export const VAURS_PULSE_YEAR_START = 2026;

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

type PulseProject = {
  created_at?: string | null;
  updated_at?: string | null;
  last_state_at?: string | null;
  state_count?: number | null;
};

function collectDayCounts(projects: PulseProject[], year: number): Map<string, number> {
  const byDay = new Map<string, number>();
  for (const p of projects) {
    const stamps = [p.last_state_at, p.updated_at, p.created_at]
      .map((s) => String(s || "").trim())
      .filter(Boolean);
    const seen = new Set<string>();
    for (const s of stamps) {
      const t = Date.parse(s);
      if (!Number.isFinite(t)) continue;
      const d = new Date(t);
      if (d.getUTCFullYear() !== year) continue;
      const key = isoDay(d);
      if (seen.has(key)) continue;
      seen.add(key);
      byDay.set(key, (byDay.get(key) || 0) + 1);
    }
  }
  return byDay;
}

/** Years from launch through current (and any older project years), newest first. */
export function vaultsPulseYearOptions(
  projects: PulseProject[],
  now = new Date(),
): number[] {
  const current = now.getUTCFullYear();
  const years = new Set<number>();
  const end = Math.max(current, VAURS_PULSE_YEAR_START);
  for (let y = end; y >= VAURS_PULSE_YEAR_START; y--) years.add(y);
  for (const p of projects) {
    for (const s of [p.last_state_at, p.updated_at, p.created_at]) {
      const t = Date.parse(String(s || ""));
      if (!Number.isFinite(t)) continue;
      const y = new Date(t).getUTCFullYear();
      if (y >= VAURS_PULSE_YEAR_START && y <= end + 1) years.add(y);
    }
  }
  return [...years].sort((a, b) => b - a);
}

/** Human label for a pulse cell hover (date + seal/activity count). */
export function formatVaultsPulseHover(cell: VaultsPulseCell): string {
  if (!cell.inYear) return "Outside selected year";
  const d = new Date(`${cell.date}T12:00:00.000Z`);
  const dateLabel = d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  if (cell.count <= 0) return `${dateLabel}: no Seal activity`;
  const n = cell.count;
  return `${dateLabel}: ${n} Seal ${n === 1 ? "day" : "signals"}`;
}

/** Build a Cursor-style year heatmap + record line from vault activity timestamps. */
export function buildVaultsPulseFromProjects(
  projects: PulseProject[],
  now = new Date(),
  yearOverride?: number,
): VaultsPulseSummary {
  const year = yearOverride ?? now.getUTCFullYear();
  const byDay = collectDayCounts(projects, year);

  const start = new Date(Date.UTC(year, 0, 1));
  const startDow = start.getUTCDay(); // 0 Sun
  const mondayOffset = (startDow + 6) % 7;
  const gridStart = new Date(start);
  gridStart.setUTCDate(start.getUTCDate() - mondayOffset);

  const heatmap: number[][] = [];
  const cells: VaultsPulseCell[][] = [];
  let contributions = 0;
  for (let w = 0; w < 53; w++) {
    const week: number[] = [];
    const weekCells: VaultsPulseCell[] = [];
    for (let d = 0; d < 7; d++) {
      const cell = new Date(gridStart);
      cell.setUTCDate(gridStart.getUTCDate() + w * 7 + d);
      const key = isoDay(cell);
      const inYear = cell.getUTCFullYear() === year;
      const count = inYear ? byDay.get(key) || 0 : 0;
      if (count > 0) contributions += 1;
      const level = clampLevel(count);
      week.push(level);
      weekCells.push({ date: key, count, level, inYear });
    }
    heatmap.push(week);
    cells.push(weekCells);
  }

  const totalRecords = projects.reduce((n, p) => n + Math.max(0, Number(p.state_count || 0)), 0);

  // 12-bucket cumulative record line (SoR for vault models), ending Today.
  const buckets = 12;
  const recordSeries: { label: string; value: number }[] = [];
  const msPerBucket = (365.25 * 24 * 60 * 60 * 1000) / buckets;
  const yearStartMs = Date.UTC(year, 0, 1);
  const yearEndMs = Date.UTC(year + 1, 0, 1) - 1;
  const nowMs = now.getTime();
  const seriesCap = year === now.getUTCFullYear() ? Math.min(nowMs, yearEndMs) : yearEndMs;

  for (let i = 0; i < buckets; i++) {
    const end = Math.min(yearStartMs + (i + 1) * msPerBucket, seriesCap);
    let running = 0;
    for (const p of projects) {
      const t = Date.parse(String(p.last_state_at || p.updated_at || p.created_at || ""));
      if (!Number.isFinite(t) || t > end) continue;
      if (new Date(t).getUTCFullYear() > year) continue;
      running += Math.max(0, Number(p.state_count || 0));
    }
    const label =
      i === 0
        ? "Jan"
        : i === buckets - 1
          ? year === now.getUTCFullYear()
            ? "Today"
            : "Dec"
          : "";
    recordSeries.push({ label, value: running });
  }
  if (recordSeries.length > 0) {
    recordSeries[0]!.label = recordSeries[0]!.label || "Jan";
    recordSeries[recordSeries.length - 1]!.label =
      year === now.getUTCFullYear() ? "Today" : "Dec";
  }

  return { year, contributions, heatmap, cells, recordSeries, totalRecords };
}
