import { getZonedParts } from "@/lib/scheduling/beta-intro-slots";
import { getBetaIntroSchedulerConfig } from "@/lib/scheduling/beta-intro-config";

/** Days until next Monday in the scheduler timezone (always next week, never today). */
export function daysUntilNextWeekStart(now = new Date()): number {
  const { timezone } = getBetaIntroSchedulerConfig();
  const parts = getZonedParts(now, timezone);
  const daysUntilMonday = (1 - parts.weekday + 7) % 7;
  return daysUntilMonday === 0 ? 7 : daysUntilMonday;
}

export function joinBetaSlotsUrl(): string {
  const startOffsetDays = daysUntilNextWeekStart();
  return `/api/beta/intro-slots?startOffsetDays=${startOffsetDays}&horizonDays=7`;
}
