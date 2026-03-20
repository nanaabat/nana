/**
 * Stats below heatmap: Most active month/day, Longest streak, Current streak.
 * See docs/esi-mvp-ui-requirements.md §4.2.
 */

export interface ActivityStats {
  mostActiveMonth: string;
  mostActiveDay: string;
  longestStreakDays: number;
  currentStreakDays: number;
}

interface ActivityStatsRowProps {
  stats: ActivityStats;
}

export function ActivityStatsRow({ stats }: ActivityStatsRowProps) {
  return (
    <div className="esi-activity-stats grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      <div className="esi-activity-stats__item">
        <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
          Most active month
        </p>
        <p className="mt-1 text-base font-semibold text-[var(--esi-text)]">
          {stats.mostActiveMonth}
        </p>
      </div>
      <div className="esi-activity-stats__item">
        <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
          Most active day
        </p>
        <p className="mt-1 text-base font-semibold text-[var(--esi-text)]">
          {stats.mostActiveDay}
        </p>
      </div>
      <div className="esi-activity-stats__item">
        <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
          Longest streak
        </p>
        <p className="mt-1 text-base font-semibold text-[var(--esi-text)]">
          {stats.longestStreakDays}d
        </p>
      </div>
      <div className="esi-activity-stats__item">
        <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
          Current streak
        </p>
        <p className="mt-1 text-base font-semibold text-[var(--esi-text)]">
          {stats.currentStreakDays}d
        </p>
      </div>
    </div>
  );
}
