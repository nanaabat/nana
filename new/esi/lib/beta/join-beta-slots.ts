import { addCalendarDays, getZonedParts } from "@/lib/scheduling/beta-intro-slots";
import { getBetaIntroSchedulerConfig } from "@/lib/scheduling/beta-intro-config";

/** Days from today through Sunday (inclusive) in the scheduler timezone. */
export function daysLeftInWeekIncludingToday(now = new Date()): number {
  const { timezone } = getBetaIntroSchedulerConfig();
  const parts = getZonedParts(now, timezone);
  // JS weekday: 0=Sun … 6=Sat. Sun → 1 day left; Mon → 7; Sat → 2.
  return parts.weekday === 0 ? 1 : 8 - parts.weekday;
}

/**
 * Horizon covering the rest of this calendar week plus the full next week
 * (Mon–Sun), in the scheduler timezone.
 */
export function joinBetaHorizonDays(now = new Date()): number {
  return daysLeftInWeekIncludingToday(now) + 7;
}

/** @deprecated Prefer joinBetaHorizonDays; kept for older call sites. */
export function daysUntilNextWeekStart(now = new Date()): number {
  const { timezone } = getBetaIntroSchedulerConfig();
  const parts = getZonedParts(now, timezone);
  const daysUntilMonday = (1 - parts.weekday + 7) % 7;
  return daysUntilMonday === 0 ? 7 : daysUntilMonday;
}

/** Monday (Y-M-D) of the week that contains `date` in the scheduler timezone. */
export function mondayOfWeekContaining(
  year: number,
  month: number,
  day: number,
  weekday: number,
): { year: number; month: number; day: number } {
  const back = weekday === 0 ? 6 : weekday - 1;
  return addCalendarDays(year, month, day, -back);
}

export function weekMondayKey(
  year: number,
  month: number,
  day: number,
  weekday: number,
): string {
  const mon = mondayOfWeekContaining(year, month, day, weekday);
  return `${mon.year}-${String(mon.month).padStart(2, "0")}-${String(mon.day).padStart(2, "0")}`;
}

export function joinBetaSlotsUrl(now = new Date()): string {
  const horizonDays = joinBetaHorizonDays(now);
  return `/api/beta/intro-slots?startOffsetDays=0&horizonDays=${horizonDays}`;
}

/** Match intro-slot generator: do not offer times that start within the next 2 hours. */
export const JOIN_BETA_SLOT_MIN_LEAD_MS = 2 * 60 * 60 * 1000;

/** Drop days/times that have already passed (or are inside the min-lead window). */
export function filterFutureKickoffSlots<T extends { startsAt: string }>(
  slots: T[],
  now = new Date(),
  minLeadMs = JOIN_BETA_SLOT_MIN_LEAD_MS,
): T[] {
  const minStart = now.getTime() + minLeadMs;
  return slots.filter((s) => {
    const t = new Date(s.startsAt).getTime();
    return Number.isFinite(t) && t >= minStart;
  });
}
