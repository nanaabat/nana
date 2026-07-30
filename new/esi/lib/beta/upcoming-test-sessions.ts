import {
  formatHourLabel,
  WEEKDAY_LABELS,
  type TestWindow,
} from "@/lib/beta/join-beta-program";
import { etInstantForHour } from "@/lib/beta/test-station";
import { etParts } from "@/lib/issues/et-time";

export type UpcomingTestSession = {
  etDate: string;
  weekday: number;
  hour: number;
  startsAt: Date;
  endsAt: Date;
  window: TestWindow;
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Add civil days to a YYYY-MM-DD string (calendar arithmetic, not TZ wall-clock). */
export function addCivilDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));
  base.setUTCDate(base.getUTCDate() + days);
  return `${base.getUTCFullYear()}-${pad2(base.getUTCMonth() + 1)}-${pad2(base.getUTCDate())}`;
}

function isoWeekdayForEtDate(dateStr: string): number {
  return etParts(etInstantForHour(dateStr, 12)).weekday;
}

/**
 * Next N upcoming weekly test sessions after `now`, as concrete ET dates + hours.
 * Skips the current hour block (strictly future starts).
 */
export function listUpcomingTestSessions(
  windows: TestWindow[],
  now = new Date(),
  limit = 5,
): UpcomingTestSession[] {
  if (!windows.length || limit <= 0) return [];

  const sorted = [...windows].sort(
    (a, b) => a.weekday - b.weekday || a.hour - b.hour,
  );
  const today = etParts(now).dateStr;
  const out: UpcomingTestSession[] = [];
  const maxDays = 7 * 8; // eight weeks is enough for sparse schedules

  for (let dayOffset = 0; dayOffset < maxDays && out.length < limit; dayOffset++) {
    const etDate = addCivilDays(today, dayOffset);
    const weekday = isoWeekdayForEtDate(etDate);
    for (const window of sorted) {
      if (window.weekday !== weekday) continue;
      const startsAt = etInstantForHour(etDate, window.hour);
      if (startsAt.getTime() <= now.getTime()) continue;
      out.push({
        etDate,
        weekday,
        hour: window.hour,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 60 * 60 * 1000),
        window,
      });
      if (out.length >= limit) break;
    }
  }

  return out;
}

/** e.g. "Tuesday, July 22 · 10:00 AM-11:00 AM ET" */
export function formatUpcomingTestSession(session: UpcomingTestSession): string {
  const dayName =
    WEEKDAY_LABELS[session.weekday] ??
    session.startsAt.toLocaleDateString("en-US", {
      weekday: "long",
      timeZone: "America/New_York",
    });
  const monthDay = session.startsAt.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "America/New_York",
  });
  const start = formatHourLabel(session.hour);
  const end = formatHourLabel((session.hour + 1) % 24);
  return `${dayName}, ${monthDay} · ${start}-${end} ET`;
}
