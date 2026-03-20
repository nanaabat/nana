"use client";

import { useEffect, useMemo, useState } from "react";
import { ActivityHeatmap } from "@/components/activity/ActivityHeatmap";
import { ActivityStatsRow } from "@/components/activity/ActivityStatsRow";
import { ActivityMessageHeatmap } from "@/components/activity/ActivityMessageHeatmap";
import type { ActivityStats } from "@/components/activity/ActivityStatsRow";
import type { DayActivity } from "@/components/activity/ActivityHeatmap";
import type { ActivityLevel } from "@/lib/db/activity";

export default function ActivityPage() {
  const [tab, setTab] = useState<"commits" | "streak" | "momentum">("commits");
  const [range, setRange] = useState<"week" | "month">("week");

  const [stats, setStats] = useState<ActivityStats>({
    mostActiveMonth: "—",
    mostActiveDay: "—",
    longestStreakDays: 0,
    currentStreakDays: 0,
  });
  const [activeDays, setActiveDays] = useState(0);
  const [days, setDays] = useState<DayActivity[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/activity/summary", { cache: "no-store" });
        if (!res.ok) return;
        const json: {
          days: { date: string; level: ActivityLevel }[];
          stats: {
            activeDays: number;
            mostActiveDay: { date: string | null; level: ActivityLevel };
            mostActiveMonth: { month: string | null; level: ActivityLevel };
            currentStreakDays: number;
            longestStreakDays: number;
          };
        } = await res.json();
        if (cancelled) return;

        setDays(
          json.days.map((d) => ({
            date: d.date,
            count: d.level,
            events: "events" in d && typeof d.events === "number" ? d.events : undefined,
          }))
        );
        setActiveDays(json.stats.activeDays);
        setStats({
          mostActiveMonth: json.stats.mostActiveMonth.month ?? "—",
          mostActiveDay: json.stats.mostActiveDay.date ?? "—",
          longestStreakDays: json.stats.longestStreakDays,
          currentStreakDays: json.stats.currentStreakDays,
        });
      } catch {
        // keep defaults
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const message = useMemo(() => {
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

    const seed = range === "week" ? weekSeedUTC() : monthSeedUTC();
    const s = stats.currentStreakDays;
    const pools = {
      start: ["NICE START", "KEEP GOING", "BUILD FLOW", "STAY IN MOTION"],
      momentum: ["GOOD MOMENTUM", "YOU’RE IN FLOW", "SOLID PROGRESS", "KEEP THE THREAD"],
      wellDone: ["WELL DONE", "STRONG WEEK", "GREAT PACE", "KEEP IT ALIVE"],
      exceptional: ["EXCELLENT", "ELITE RHYTHM", "ON A ROLL", "THIS IS CRAFT"],
      none: ["START HERE", "BEGIN", "FIRST COMMIT", "MAKE IT REAL"],
    } as const;

    let pool: readonly string[];
    if (s >= 14) pool = pools.exceptional;
    else if (s >= 7) pool = pools.wellDone;
    else if (s >= 3) pool = pools.momentum;
    else if (s >= 1) pool = pools.start;
    else pool = pools.none;

    return pool[(seed + s) % pool.length];
  }, [range, stats.currentStreakDays]);

  const hasData = days.length > 0;
  const heatmapDays = hasData ? days : [];

  return (
    <section className="rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
            Your activity
          </p>
          <p className="mt-2 text-4xl font-semibold tracking-tight text-[var(--esi-text)]">
            {activeDays.toLocaleString()}
          </p>
          <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
            Days with commits or new projects
          </p>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-1.5">
          {[
            { k: "commits", label: "Commits" },
            { k: "streak", label: "Streak" },
            { k: "momentum", label: "Momentum" },
          ].map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setTab(t.k as any)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab === t.k
                  ? "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)]"
                  : "text-[var(--esi-text-muted)] hover:bg-[var(--esi-surface-elevated)] hover:text-[var(--esi-text)]"
              }`}
              aria-pressed={tab === t.k}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === "commits" && (
        <>
          <div className="mt-6">
            <ActivityHeatmap days={heatmapDays} ariaLabel="Workspace activity per day" />
          </div>
          <div className="mt-6">
            <ActivityStatsRow stats={stats} />
          </div>
        </>
      )}

      {tab === "streak" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-5">
            <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
              Current streak
            </p>
            <p className="mt-2 text-3xl font-semibold text-[var(--esi-text)]">
              {stats.currentStreakDays}d
            </p>
          </div>
          <div className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-5">
            <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
              Best streak
            </p>
            <p className="mt-2 text-3xl font-semibold text-[var(--esi-text)]">
              {stats.longestStreakDays}d
            </p>
          </div>
          <div className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-5">
            <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
              Meaning
            </p>
            <p className="mt-2 text-sm text-[var(--esi-text)]">
              {stats.currentStreakDays >= 7
                ? "You’re building rhythm."
                : stats.currentStreakDays >= 3
                  ? "Consistency is forming."
                  : stats.currentStreakDays >= 1
                    ? "You’re in motion."
                    : "Start with one commit."}
            </p>
          </div>
        </div>
      )}

      {tab === "momentum" && (
        <div className="mt-6">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-medium text-[var(--esi-text)]">
              Your momentum {range === "week" ? "this week" : "this month"}
            </p>
            <div className="flex items-center gap-2 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-1.5">
              <button
                type="button"
                onClick={() => setRange("week")}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  range === "week"
                    ? "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)]"
                    : "text-[var(--esi-text-muted)] hover:bg-[var(--esi-surface-elevated)] hover:text-[var(--esi-text)]"
                }`}
                aria-pressed={range === "week"}
              >
                Week
              </button>
              <button
                type="button"
                onClick={() => setRange("month")}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  range === "month"
                    ? "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)]"
                    : "text-[var(--esi-text-muted)] hover:bg-[var(--esi-surface-elevated)] hover:text-[var(--esi-text)]"
                }`}
                aria-pressed={range === "month"}
              >
                Month
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-4">
            <ActivityMessageHeatmap message={message} ariaLabel="Momentum message heatmap" />
          </div>
        </div>
      )}
    </section>
  );
}
