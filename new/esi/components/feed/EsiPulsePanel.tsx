"use client";

import { useMemo, useState } from "react";
import { ActivityHeatmap } from "@/components/activity/ActivityHeatmap";
import { ActivityStatsRow } from "@/components/activity/ActivityStatsRow";
import { ActivityMessageHeatmap } from "@/components/activity/ActivityMessageHeatmap";
import type { ActivityStats } from "@/components/activity/ActivityStatsRow";
import type { DayActivity } from "@/components/activity/ActivityHeatmap";

type EsiPulsePanelProps = {
  hasProjects: boolean;
  activityTotal: number;
  activityDays: DayActivity[];
  activityStats: ActivityStats;
};

export function EsiPulsePanel({
  hasProjects,
  activityTotal,
  activityDays,
  activityStats,
}: EsiPulsePanelProps) {
  const [tab, setTab] = useState<"pulse" | "streak" | "momentum">("pulse");
  const [momentumRange, setMomentumRange] = useState<"week" | "month">("week");
  const [momentumCopied, setMomentumCopied] = useState(false);

  const momentumMessage = useMemo(() => {
    function weekSeedUTC(): number {
      const now = new Date();
      const y = now.getUTCFullYear();
      const start = new Date(Date.UTC(y, 0, 1));
      const dayOfYear = Math.floor((now.getTime() - start.getTime()) / 86_400_000) + 1;
      return Math.floor((dayOfYear + start.getUTCDay()) / 7);
    }

    function monthSeedUTC(): number {
      const now = new Date();
      return now.getUTCFullYear() * 12 + now.getUTCMonth();
    }

    const seed = momentumRange === "week" ? weekSeedUTC() : monthSeedUTC();
    const pools = {
      start: ["Thread started.", "First pulse recorded.", "Momentum begins.", "A moment saved."],
      momentum: ["Steady pulse.", "Rhythm forming.", "Timeline breathing.", "Craft in motion."],
      wellDone: ["Strong pulse.", "Deep week.", "Vault alive.", "Keep the thread."],
      exceptional: ["Exceptional rhythm.", "Elite consistency.", "Time on your side.", "Full Chronicle energy."],
      empty: ["Pair a vault to start your pulse.", "Initialize a vault — pulse begins with one commit."],
      none: ["One commit lights the grid.", "Your pulse starts today.", "Make a moment — the grid responds."],
    } as const;

    if (!hasProjects) return pools.empty[seed % pools.empty.length];

    const s = activityStats.currentStreakDays;
    let pool: readonly string[];
    if (s >= 14) pool = pools.exceptional;
    else if (s >= 7) pool = pools.wellDone;
    else if (s >= 3) pool = pools.momentum;
    else if (s >= 1) pool = pools.start;
    else pool = pools.none;

    return pool[(seed + s) % pool.length];
  }, [activityStats.currentStreakDays, hasProjects, momentumRange]);

  const momentumShareText = useMemo(() => {
    if (!hasProjects) return "Esi — Pair a vault to start your pulse.";
    const streak = activityStats.currentStreakDays;
    const rangeLabel = momentumRange === "week" ? "this week" : "this month";
    if (streak <= 0) return `Esi — Fresh pulse ${rangeLabel}.`;
    return `Esi — ${momentumMessage} (${streak}d streak ${rangeLabel}).`;
  }, [activityStats.currentStreakDays, hasProjects, momentumMessage, momentumRange]);

  async function copyMomentum() {
    try {
      await navigator.clipboard.writeText(momentumShareText);
      setMomentumCopied(true);
      window.setTimeout(() => setMomentumCopied(false), 1500);
    } catch {
      // ignore
    }
  }

  return (
    <section className="esi-pulse" aria-labelledby="esi-pulse-heading">
      <div className="esi-pulse__top">
        <div>
          <p className="esi-pulse__eyebrow">Esi pulse</p>
          <p id="esi-pulse-heading" className="esi-pulse__metric">
            {activityTotal.toLocaleString()}
          </p>
          <p className="esi-pulse__sub">Days your timeline moved — commits & new vaults</p>
        </div>

        <div className="esi-pulse__tabs" role="tablist" aria-label="Pulse views">
          {(["pulse", "streak", "momentum"] as const).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`esi-pulse__tab${tab === key ? " is-active" : ""}`}
              onClick={() => setTab(key)}
            >
              {key === "pulse" ? "Pulse" : key === "streak" ? "Streak" : "Momentum"}
            </button>
          ))}
        </div>
      </div>

      {tab === "pulse" && (
        <>
          <div className="esi-pulse__heatmap">
            <ActivityHeatmap days={activityDays} variant="esi" ariaLabel="Esi pulse per day" />
          </div>
          <ActivityStatsRow stats={activityStats} />
        </>
      )}

      {tab === "streak" && (
        <div className="esi-pulse__streak-grid">
          <div className="esi-pulse__streak-card">
            <p className="esi-pulse__streak-label">Current streak</p>
            <p className="esi-pulse__streak-value">{activityStats.currentStreakDays}d</p>
            <p className="esi-pulse__streak-note">Consecutive days with timeline activity</p>
          </div>
          <div className="esi-pulse__streak-card">
            <p className="esi-pulse__streak-label">Best streak</p>
            <p className="esi-pulse__streak-value">{activityStats.longestStreakDays}d</p>
            <p className="esi-pulse__streak-note">Personal record</p>
          </div>
          <div className="esi-pulse__streak-card">
            <p className="esi-pulse__streak-label">Rhythm</p>
            <p className="esi-pulse__streak-copy">
              {activityStats.currentStreakDays >= 7
                ? "Your Chronicle has a heartbeat."
                : activityStats.currentStreakDays >= 1
                  ? "Keep showing up — the grid remembers."
                  : "One commit starts the streak."}
            </p>
          </div>
        </div>
      )}

      {tab === "momentum" && (
        <div className="esi-pulse__momentum">
          <div className="esi-pulse__momentum-head">
            <p className="esi-pulse__momentum-line">{momentumMessage}</p>
            {momentumCopied ? <span className="esi-pulse__copied">Copied</span> : null}
            <div className="esi-pulse__momentum-actions">
              <button
                type="button"
                className={`esi-pulse__range${momentumRange === "week" ? " is-active" : ""}`}
                onClick={() => setMomentumRange("week")}
              >
                Week
              </button>
              <button
                type="button"
                className={`esi-pulse__range${momentumRange === "month" ? " is-active" : ""}`}
                onClick={() => setMomentumRange("month")}
              >
                Month
              </button>
              <button type="button" className="esi-pulse__share" onClick={copyMomentum}>
                Share
              </button>
            </div>
          </div>
          <div className="esi-pulse__momentum-canvas">
            <ActivityMessageHeatmap message={momentumMessage} />
          </div>
        </div>
      )}
    </section>
  );
}
