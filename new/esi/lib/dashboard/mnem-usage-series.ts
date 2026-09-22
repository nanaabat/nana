/**
 * Demo / empty Mnem series for Usage chart until enough burn history exists.
 */

export type MnemUsageRange = "1d" | "7d" | "30d" | "mtd" | "last_month";

export type MnemDayPoint = {
  date: string;
  label: string;
  echo: number;
  orwd: number;
  total: number;
};

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function addUtcDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x;
}

function formatDayLabel(d: Date): string {
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
}

function formatIsoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function daysForMnemRange(range: MnemUsageRange, now = new Date()): Date[] {
  const today = startOfUtcDay(now);
  if (range === "1d") return [today];
  if (range === "7d") return Array.from({ length: 7 }, (_, i) => addUtcDays(today, i - 6));
  if (range === "30d") return Array.from({ length: 30 }, (_, i) => addUtcDays(today, i - 29));
  if (range === "mtd") {
    const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    const out: Date[] = [];
    for (let d = start; d <= today; d = addUtcDays(d, 1)) out.push(d);
    return out;
  }
  const firstThis = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const lastPrev = addUtcDays(firstThis, -1);
  const firstPrev = new Date(Date.UTC(lastPrev.getUTCFullYear(), lastPrev.getUTCMonth(), 1));
  const out: Date[] = [];
  for (let d = firstPrev; d <= lastPrev; d = addUtcDays(d, 1)) out.push(d);
  return out;
}

export function rangeLabel(range: MnemUsageRange, now = new Date()): string {
  const days = daysForMnemRange(range, now);
  if (days.length === 0) return "";
  const a = formatDayLabel(days[0]!);
  const b = formatDayLabel(days[days.length - 1]!);
  return a === b ? a : `${a} - ${b}`;
}

/** Cumulative series from real burn days (preferred) or period totals. */
export function buildCumulativeMnemSeries(params: {
  range: MnemUsageRange;
  echoUsed: number;
  orwdUsed: number;
  burnDays?: { date: string; echo: number; orwd: number }[];
  now?: Date;
}): MnemDayPoint[] {
  const days = daysForMnemRange(params.range, params.now);
  const byDate = new Map(
    (params.burnDays ?? []).map((d) => [d.date, { echo: d.echo, orwd: d.orwd }])
  );

  let echoCum = 0;
  let orwdCum = 0;
  const points = days.map((d) => {
    const key = formatIsoDay(d);
    const hit = byDate.get(key);
    if (hit) {
      echoCum += hit.echo;
      orwdCum += hit.orwd;
    }
    return {
      date: key,
      label: formatDayLabel(d),
      echo: echoCum,
      orwd: orwdCum,
      total: echoCum + orwdCum,
    };
  });

  // If no day-level burns yet but period totals exist, ramp on the last third.
  if (
    echoCum === 0 &&
    orwdCum === 0 &&
    (params.echoUsed > 0 || params.orwdUsed > 0) &&
    points.length > 0
  ) {
    const n = points.length;
    const rampStart = Math.max(0, Math.floor(n * 0.55));
    const echoStep = params.echoUsed / Math.max(1, n - rampStart);
    const orwdStep = params.orwdUsed / Math.max(1, n - rampStart);
    let e = 0;
    let o = 0;
    return points.map((p, i) => {
      if (i >= rampStart) {
        e = Math.min(params.echoUsed, e + echoStep);
        o = Math.min(params.orwdUsed, o + orwdStep);
      }
      if (i === n - 1) {
        e = params.echoUsed;
        o = params.orwdUsed;
      }
      const echo = Math.round(e);
      const orwd = Math.round(o);
      return { ...p, echo, orwd, total: echo + orwd };
    });
  }

  return points;
}
