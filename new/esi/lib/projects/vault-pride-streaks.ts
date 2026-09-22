/**
 * Studio pride streaks from Mnem burn days (or legacy seal_days).
 * Language: Best streak / On a run.
 */

import type { VaultSealDay } from "@/lib/projects/vault-seals";

export type VaultsPrideStreaks = {
  currentStreakDays: number;
  longestStreakDays: number;
  activeDays: number;
};

type DayCount = { date: string; count: number };

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addUtcDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x;
}

export function vaultPrideStreaksFromDays(
  days: DayCount[],
  now = new Date()
): VaultsPrideStreaks {
  const byDay = new Map<string, number>();
  for (const entry of days) {
    if (!entry.date || entry.count <= 0) continue;
    byDay.set(entry.date, (byDay.get(entry.date) ?? 0) + entry.count);
  }
  const activeDays = byDay.size;
  if (activeDays === 0) {
    return { currentStreakDays: 0, longestStreakDays: 0, activeDays: 0 };
  }

  const sorted = [...byDay.keys()].sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T12:00:00.000Z`);
    const cur = new Date(`${sorted[i]}T12:00:00.000Z`);
    const gap = (cur.getTime() - prev.getTime()) / 86_400_000;
    if (gap === 1) {
      run += 1;
      longest = Math.max(longest, run);
    } else {
      run = 1;
    }
  }

  const today = isoDay(now);
  const yesterday = isoDay(addUtcDays(new Date(`${today}T12:00:00.000Z`), -1));
  let tailStart = today;
  if (!byDay.has(today)) {
    if (!byDay.has(yesterday)) {
      return { currentStreakDays: 0, longestStreakDays: longest, activeDays };
    }
    tailStart = yesterday;
  }

  let current = 0;
  for (let d = new Date(`${tailStart}T12:00:00.000Z`); ; d = addUtcDays(d, -1)) {
    const key = isoDay(d);
    if (!byDay.has(key)) break;
    current += 1;
  }

  return {
    currentStreakDays: current,
    longestStreakDays: Math.max(longest, current),
    activeDays,
  };
}

/** @deprecated Prefer vaultPrideStreaksFromDays with Mnem burn days. */
export function vaultPrideStreaks(
  projects: { seal_days?: VaultSealDay[] }[],
  now = new Date()
): VaultsPrideStreaks {
  const days: DayCount[] = [];
  for (const p of projects) {
    for (const entry of p.seal_days ?? []) {
      if (!entry.date || entry.count <= 0) continue;
      days.push({ date: entry.date, count: entry.count });
    }
  }
  return vaultPrideStreaksFromDays(days, now);
}
