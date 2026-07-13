/** Period math for Ops To-do station (America/New_York civil dates). */

export type OpsTodoPeriod = "day" | "week" | "month";

export type OpsTodoPeriodRange = {
  startDate: string;
  endDate: string;
};

const TZ = "America/New_York";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isOpsTodoPeriod(value: string): value is OpsTodoPeriod {
  return value === "day" || value === "week" || value === "month";
}

function etDateParts(now = new Date()): {
  year: number;
  month: number;
  day: number;
  weekday: number;
  dateStr: string;
} {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(now).map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  const weekdayMap: Record<string, number> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  return {
    year,
    month,
    day,
    weekday: weekdayMap[parts.weekday] ?? 1,
    dateStr: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  };
}

/** Civil YYYY-MM-DD for an instant (ET), or today when omitted / invalid. */
export function normalizeAnchorDate(raw?: string | null, now = new Date()): string {
  const trimmed = raw?.trim() || "";
  if (DATE_RE.test(trimmed)) return trimmed;
  return etDateParts(now).dateStr;
}

function addDaysToDateStr(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const utc = Date.UTC(y!, m! - 1, d! + days, 12, 0, 0);
  const dt = new Date(utc);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
    dt.getUTCDate(),
  ).padStart(2, "0")}`;
}

/** Instant near noon ET for a civil date (stable for week math). */
function anchorNoonGuess(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!, 16, 0, 0));
}

function etWeekStartDate(dateStr: string): string {
  const p = etDateParts(anchorNoonGuess(dateStr));
  const utcNoon = Date.UTC(p.year, p.month - 1, p.day, 12, 0, 0);
  const offsetDays = p.weekday - 1;
  const mon = new Date(utcNoon - offsetDays * 24 * 60 * 60 * 1000);
  const y = mon.getUTCFullYear();
  const m = String(mon.getUTCMonth() + 1).padStart(2, "0");
  const d = String(mon.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function opsTodoPeriodRange(
  period: OpsTodoPeriod,
  anchor: string,
): OpsTodoPeriodRange {
  const date = normalizeAnchorDate(anchor);
  if (period === "day") {
    return { startDate: date, endDate: date };
  }
  if (period === "week") {
    const startDate = etWeekStartDate(date);
    return { startDate, endDate: addDaysToDateStr(startDate, 6) };
  }
  const startDate = `${date.slice(0, 7)}-01`;
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const endDate = `${date.slice(0, 7)}-${String(lastDay).padStart(2, "0")}`;
  return { startDate, endDate };
}

export function shiftOpsTodoAnchor(
  period: OpsTodoPeriod,
  anchor: string,
  delta: number,
): string {
  const date = normalizeAnchorDate(anchor);
  if (period === "day") return addDaysToDateStr(date, delta);
  if (period === "week") return addDaysToDateStr(date, delta * 7);
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  const next = new Date(Date.UTC(year, month - 1 + delta, 1, 12, 0, 0));
  const maxDay = new Date(
    Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0),
  ).getUTCDate();
  next.setUTCDate(Math.min(day, maxDay));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(
    next.getUTCDate(),
  ).padStart(2, "0")}`;
}

export function formatOpsTodoPeriodLabel(
  period: OpsTodoPeriod,
  range: OpsTodoPeriodRange,
): string {
  if (period === "day") {
    return new Date(`${range.startDate}T12:00:00.000Z`).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  if (period === "week") {
    const start = new Date(`${range.startDate}T12:00:00.000Z`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    const end = new Date(`${range.endDate}T12:00:00.000Z`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
    return `${start} to ${end}`;
  }
  return new Date(`${range.startDate}T12:00:00.000Z`).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** ET calendar date for a dated item, or null when undated. */
export function opsTodoItemDateKey(item: {
  due_on: string | null;
  starts_at: string | null;
}): string | null {
  if (item.due_on) return item.due_on.slice(0, 10);
  if (item.starts_at) return etDateParts(new Date(item.starts_at)).dateStr;
  return null;
}

export function isOpsTodoUndated(item: {
  due_on: string | null;
  starts_at: string | null;
}): boolean {
  return opsTodoItemDateKey(item) == null;
}

export function opsTodoItemInPeriod(
  item: { due_on: string | null; starts_at: string | null },
  range: OpsTodoPeriodRange,
): boolean {
  const key = opsTodoItemDateKey(item);
  if (!key) return false;
  return key >= range.startDate && key <= range.endDate;
}

/**
 * ISO window for calendar projection (small buffer around the ET period).
 * Uses noon-anchor offsets rather than exact DST boundaries; buffer covers edges.
 */
export function opsTodoPeriodFetchWindow(range: OpsTodoPeriodRange): {
  from: string;
  to: string;
} {
  const from = new Date(`${range.startDate}T00:00:00-05:00`);
  from.setUTCDate(from.getUTCDate() - 1);
  const to = new Date(`${range.endDate}T23:59:59-04:00`);
  to.setUTCDate(to.getUTCDate() + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}
