import { env } from "@/config/env";

const TZ = () => env.ESI_BETA_SCHEDULER_TIMEZONE?.trim() || "America/New_York";

/** Calendar parts for `now` in the scheduler timezone. */
export function etParts(now = new Date()): {
  year: number;
  month: number;
  day: number;
  weekday: number; // 1=Mon … 7=Sun (ISO)
  hour: number;
  minute: number;
  dateStr: string; // YYYY-MM-DD
} {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ(),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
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
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    dateStr: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  };
}

/** Monday (ISO) of the ET week containing `now`, as YYYY-MM-DD. */
export function etWeekStart(now = new Date()): string {
  const p = etParts(now);
  const utcNoon = Date.UTC(p.year, p.month - 1, p.day, 12, 0, 0);
  const offsetDays = p.weekday - 1; // Mon=0
  const mon = new Date(utcNoon - offsetDays * 24 * 60 * 60 * 1000);
  const y = mon.getUTCFullYear();
  const m = String(mon.getUTCMonth() + 1).padStart(2, "0");
  const d = String(mon.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function etDayBoundsIso(dateStr: string): { start: string; end: string } {
  // Approximate ET day as UTC-4/UTC-5 via formatter — use noon anchors + offset.
  // Practical approach: interpret dateStr as America/New_York civil day via Temporal-less trick:
  // find UTC instants where ET date flips by binary search around known offsets.
  const startGuess = new Date(`${dateStr}T08:00:00.000Z`); // mid-range for ET
  // Walk back until ET date is previous day
  let t = startGuess.getTime();
  for (let i = 0; i < 48; i++) {
    const p = etParts(new Date(t));
    if (p.dateStr < dateStr) {
      t += 60 * 60 * 1000;
      break;
    }
    t -= 60 * 60 * 1000;
  }
  // Fine-tune to first hour of dateStr
  for (let i = 0; i < 120; i++) {
    const p = etParts(new Date(t));
    if (p.dateStr === dateStr && p.hour === 0 && p.minute < 15) break;
    if (p.dateStr < dateStr) t += 15 * 60 * 1000;
    else if (p.dateStr > dateStr || p.hour > 0) t -= 15 * 60 * 1000;
    else break;
  }
  const start = new Date(t);
  const end = new Date(t + 24 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

/** Instant for a civil America/New_York date + clock time. */
export function etLocalDateTimeToUtc(
  dateStr: string,
  hour: number,
  minute = 0,
): Date {
  const { start, end } = etDayBoundsIso(dateStr);
  let t = new Date(start).getTime();
  const endMs = new Date(end).getTime();
  for (; t < endMs; t += 60 * 1000) {
    const p = etParts(new Date(t));
    if (p.dateStr === dateStr && p.hour === hour && p.minute === minute) {
      return new Date(t);
    }
  }
  // Summer-biased fallback if the minute walk misses (should be rare).
  return new Date(
    `${dateStr}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00-04:00`,
  );
}
