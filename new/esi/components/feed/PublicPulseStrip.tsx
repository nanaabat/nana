"use client";

import { ActivityHeatmap } from "@/components/activity/ActivityHeatmap";
import type { PublicPulseSummary } from "@/types/profile";

type PublicPulseStripProps = {
  pulse: PublicPulseSummary;
  handle: string;
  isOwner?: boolean;
  onTogglePublic?: (next: boolean) => void;
  pulsePublic?: boolean;
};

export function PublicPulseStrip({
  pulse,
  handle,
  isOwner = false,
  onTogglePublic,
  pulsePublic = true,
}: PublicPulseStripProps) {
  return (
    <section className="esi-public-pulse" aria-label="Designer pulse">
      <div className="esi-public-pulse__head">
        <div>
          <p className="esi-public-pulse__eyebrow">Pulse</p>
          <p className="esi-public-pulse__lede">
            {pulse.currentStreakDays > 0
              ? `${pulse.currentStreakDays} day streak · ${pulse.activeDays} active days`
              : `${pulse.activeDays} active days on the timeline`}
          </p>
        </div>
        <dl className="esi-public-pulse__stats">
          <div>
            <dt>Streak</dt>
            <dd>{pulse.currentStreakDays}d</dd>
          </div>
          <div>
            <dt>Best</dt>
            <dd>{pulse.longestStreakDays}d</dd>
          </div>
          <div>
            <dt>Active</dt>
            <dd>{pulse.activeDays}</dd>
          </div>
        </dl>
      </div>

      <ActivityHeatmap
        days={pulse.days}
        ariaLabel={`Activity pulse for @${handle}`}
        variant="esi"
      />

      {isOwner && onTogglePublic ? (
        <label className="esi-public-pulse__toggle">
          <input
            type="checkbox"
            checked={pulsePublic}
            onChange={(e) => onTogglePublic(e.target.checked)}
          />
          <span>Show pulse on public profile</span>
        </label>
      ) : null}
    </section>
  );
}
