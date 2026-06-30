import { getActivitySummaryBeta } from "@/lib/db/activity";
import type { PublicPulseSummary } from "@/types/profile";

/** Public, anonymized pulse — only when owner opted in. */
export async function getPublicPulseSummary(userId: string): Promise<PublicPulseSummary> {
  const summary = await getActivitySummaryBeta({
    userId,
    state_type: "commit",
  });

  return {
    activeDays: summary.stats.activeDays,
    currentStreakDays: summary.stats.currentStreakDays,
    longestStreakDays: summary.stats.longestStreakDays,
    days: summary.days.map((d) => ({
      date: d.date,
      count: d.level,
      events: d.events,
    })),
  };
}
