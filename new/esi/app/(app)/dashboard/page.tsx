"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PlanStrip } from "@/components/plans/PlanStrip";
import { ActivityHeatmap } from "@/components/activity/ActivityHeatmap";
import { ActivityStatsRow } from "@/components/activity/ActivityStatsRow";
import { ActivityMessageHeatmap } from "@/components/activity/ActivityMessageHeatmap";
import { ProjectList } from "@/components/projects/ProjectList";
import { planLimits } from "@/lib/constants/plans";
import {
  createLocalProject,
  loadProjectsFromStorage,
  saveProjectsToStorage,
} from "@/lib/client/projects-store";
import type { PlanSlug } from "@/types/user";
import type { ProjectWithMeta } from "@/types/project";
import type { ActivityStats } from "@/components/activity/ActivityStatsRow";
import type { DayActivity } from "@/components/activity/ActivityHeatmap";
import type { ActivityLevel } from "@/lib/db/activity";

const MOCK_PLAN: PlanSlug = "free";

export default function DashboardPage() {
  const [projects, setProjects] = useState<ProjectWithMeta[]>([]);
  const refetchProjects = useCallback(async () => {
    try {
      const res = await fetch("/api/projects", { cache: "no-store", credentials: "include" });
      if (!res.ok) return;
      const list = (await res.json()) as ProjectWithMeta[];
      setProjects(list);
    } catch {
      // Keep current state; only use localStorage when we never got a successful API response
      setProjects((prev) => (prev.length > 0 ? prev : loadProjectsFromStorage()));
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/projects", { cache: "no-store", credentials: "include" });
        if (cancelled) return;
        if (res.ok) {
          const list = (await res.json()) as ProjectWithMeta[];
          setProjects(list);
          return;
        }
      } catch {
        if (cancelled) return;
      }
      setProjects(loadProjectsFromStorage());
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onFocus = () => refetchProjects();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refetchProjects]);

  const hasProjects = projects.length > 0;

  const [activityTab, setActivityTab] = useState<
    "commits" | "streak" | "momentum"
  >("commits");
  const [momentumRange, setMomentumRange] = useState<"week" | "month">("week");
  const [momentumCopied, setMomentumCopied] = useState(false);

  const [activityStats, setActivityStats] = useState<ActivityStats>({
    mostActiveMonth: "—",
    mostActiveDay: "—",
    longestStreakDays: 0,
    currentStreakDays: 0,
  });

  const [activityTotal, setActivityTotal] = useState(0);
  const [activityDays, setActivityDays] = useState<DayActivity[]>([]);

  // Hydration-safe mock data for the heatmap skeleton.
  // The real app should use /api/activity/summary days (levels) to fill the full year.
  const mockDays: DayActivity[] = useMemo(() => {
    const out: DayActivity[] = [];
    // Fixed anchor date so SSR and client hydration match.
    const anchor = new Date("2026-03-04T00:00:00.000Z");
    for (let i = 0; i < 365; i++) {
      const d = new Date(anchor);
      d.setUTCDate(d.getUTCDate() - i);
      const date = d.toISOString().slice(0, 10);
      if (!hasProjects) {
        out.push({ date, count: 0 });
      } else {
        const hash = Array.from(date).reduce(
          (acc, ch) => acc + ch.charCodeAt(0),
          0
        );
        out.push({ date, count: hash % 5 });
      }
    }
    return out.reverse();
  }, [hasProjects]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      // If user has no projects in our current UI model, keep all zeros.
      if (!hasProjects) {
        setActivityTotal(0);
        setActivityDays([]);
        setActivityStats({
          mostActiveMonth: "—",
          mostActiveDay: "—",
          longestStreakDays: 0,
          currentStreakDays: 0,
        });
        return;
      }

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

        setActivityDays(
          json.days.map((d) => ({
            date: d.date,
            count: d.level,
            events: "events" in d && typeof d.events === "number" ? d.events : undefined,
          }))
        );
        // For the “States created” metric we want a volume-like number.
        // In beta we only have levels; use activeDays as a stable proxy for now.
        setActivityTotal(json.stats.activeDays);
        setActivityStats({
          mostActiveMonth: json.stats.mostActiveMonth.month ?? "—",
          mostActiveDay: json.stats.mostActiveDay.date ?? "—",
          longestStreakDays: json.stats.longestStreakDays,
          currentStreakDays: json.stats.currentStreakDays,
        });
      } catch {
        // Keep defaults
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [hasProjects]);

  const limits = planLimits[MOCK_PLAN];
  const canCreateProject = projects.length < limits.projects;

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

    // Message pools rotate by time window so it feels fresh without being random.
    const pools = {
      start: ["Nice start.", "Good beginning.", "Momentum starts here.", "Keep going."],
      momentum: ["Good momentum.", "You’re building flow.", "Solid progress.", "Keep the thread."],
      wellDone: ["Well done.", "Strong week.", "Great pace.", "Keep it alive."],
      exceptional: ["Exceptional consistency.", "You’re on a roll.", "This is craft.", "Elite rhythm."],
      empty: [
        "Initialize your first project to start your timeline.",
        "Start a world. Then make your first commit.",
        "Your timeline starts with one commit.",
      ],
      none: [
        "Make your first commit to start tracking progress.",
        "One commit is enough to start a streak.",
        "Commit once. The timeline begins.",
      ],
    } as const;

    if (!hasProjects) {
      return pools.empty[seed % pools.empty.length];
    }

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
    if (!hasProjects) return "Esi — Initialize your first project to start your timeline.";
    const streak = activityStats.currentStreakDays;
    const rangeLabel = momentumRange === "week" ? "this week" : "this month";
    if (streak <= 0) return `Esi — Starting fresh ${rangeLabel}.`;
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
    <div className="esi-dashboard flex flex-col gap-10">
      <PlanStrip currentPlan={MOCK_PLAN} />

      <section
        className="esi-dashboard__activity rounded-2xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-6"
        aria-labelledby="esi-activity-heading"
      >
        <div className="esi-dashboard__activity-top flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
              Your activity
            </p>
            <p
              id="esi-activity-heading"
              className="mt-2 text-4xl font-semibold tracking-tight text-[var(--esi-text)]"
            >
              {activityTotal.toLocaleString()}
            </p>
            <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
              Days with commits or new projects
            </p>
          </div>

          <div className="esi-dashboard__activity-tabs flex items-center gap-3 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-1.5">
            <button
              type="button"
              onClick={() => setActivityTab("commits")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                activityTab === "commits"
                  ? "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)]"
                  : "text-[var(--esi-text-muted)] hover:bg-[var(--esi-surface-elevated)] hover:text-[var(--esi-text)]"
              }`}
              aria-pressed={activityTab === "commits"}
            >
              Commits
            </button>
            <button
              type="button"
              onClick={() => setActivityTab("streak")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                activityTab === "streak"
                  ? "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)]"
                  : "text-[var(--esi-text-muted)] hover:bg-[var(--esi-surface-elevated)] hover:text-[var(--esi-text)]"
              }`}
              aria-pressed={activityTab === "streak"}
            >
              Streak
            </button>
            <button
              type="button"
              onClick={() => setActivityTab("momentum")}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                activityTab === "momentum"
                  ? "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)]"
                  : "text-[var(--esi-text-muted)] hover:bg-[var(--esi-surface-elevated)] hover:text-[var(--esi-text)]"
              }`}
              aria-pressed={activityTab === "momentum"}
            >
              Momentum
            </button>
          </div>
        </div>

        {activityTab === "commits" && (
          <>
            <div className="esi-dashboard__heatmap mt-6">
              <ActivityHeatmap
                days={hasProjects && activityDays.length > 0 ? activityDays : mockDays}
                ariaLabel="Workspace activity per day"
              />
            </div>
            <div className="esi-dashboard__stats mt-6">
              <ActivityStatsRow stats={activityStats} />
            </div>
          </>
        )}

        {activityTab === "streak" && (
          <div className="esi-dashboard__streak mt-6 grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-5">
              <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
                Current streak
              </p>
              <p className="mt-2 text-3xl font-semibold text-[var(--esi-text)]">
                {activityStats.currentStreakDays}d
              </p>
              <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
                Days in a row with at least one commit
              </p>
            </div>
            <div className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-5">
              <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
                Best streak
              </p>
              <p className="mt-2 text-3xl font-semibold text-[var(--esi-text)]">
                {activityStats.longestStreakDays}d
              </p>
              <p className="mt-1 text-sm text-[var(--esi-text-muted)]">
                Personal best so far
              </p>
            </div>
            <div className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-5">
              <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
                What it means
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--esi-text)]">
                {activityStats.currentStreakDays >= 7
                  ? "You’re building a real rhythm."
                  : activityStats.currentStreakDays >= 3
                    ? "Consistency is forming."
                    : activityStats.currentStreakDays >= 1
                      ? "You’re in motion."
                      : "Your streak starts with one commit."}
              </p>
              <p className="mt-2 text-xs text-[var(--esi-text-muted)]">
                Streaks count days with ≥1 commit.
              </p>
            </div>
          </div>
        )}

        {activityTab === "momentum" && (
          <div className="esi-dashboard__momentum mt-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <p className="text-sm font-medium text-[var(--esi-text)]">
                  {momentumMessage}
                </p>
                {momentumCopied && (
                  <span className="text-xs text-[var(--esi-text-muted)]">
                    Copied
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-1.5">
                <button
                  type="button"
                  onClick={() => setMomentumRange("week")}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                    momentumRange === "week"
                      ? "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)]"
                      : "text-[var(--esi-text-muted)] hover:bg-[var(--esi-surface-elevated)] hover:text-[var(--esi-text)]"
                  }`}
                  aria-pressed={momentumRange === "week"}
                >
                  Week
                </button>
                <button
                  type="button"
                  onClick={() => setMomentumRange("month")}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                    momentumRange === "month"
                      ? "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)]"
                      : "text-[var(--esi-text-muted)] hover:bg-[var(--esi-surface-elevated)] hover:text-[var(--esi-text)]"
                  }`}
                  aria-pressed={momentumRange === "month"}
                >
                  Month
                </button>
                <button
                  type="button"
                  onClick={copyMomentum}
                  className="ml-1 rounded-lg bg-[var(--esi-accent)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
                >
                  Share
                </button>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface-elevated)] p-5">
              <p className="text-xs uppercase tracking-wide text-[var(--esi-text-muted)]">
                {momentumRange === "week" ? "This week" : "This month"}
              </p>
              <div className="mt-4 overflow-hidden rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-4">
                <ActivityMessageHeatmap message={momentumMessage} />
              </div>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-sm text-[var(--esi-text-muted)]">Current streak</p>
                  <p className="mt-1 text-2xl font-semibold text-[var(--esi-text)]">
                    {activityStats.currentStreakDays}d
                  </p>
                </div>
                <div>
                  <p className="text-sm text-[var(--esi-text-muted)]">Active days</p>
                  <p className="mt-1 text-2xl font-semibold text-[var(--esi-text)]">
                    {activityTotal}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-[var(--esi-text-muted)]">Focus</p>
                  <p className="mt-1 text-sm text-[var(--esi-text)]">
                    {activityStats.currentStreakDays === 0
                      ? "Make one commit to start."
                      : "Keep the thread unbroken."}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs text-[var(--esi-text-muted)]">
                At the end of each {momentumRange}, Esi summarizes your momentum in one line.
              </p>
            </div>
          </div>
        )}
      </section>

      <ProjectList
        projects={projects}
        canCreateProject={canCreateProject}
        createProjectHref="/projects/new"
      />
    </div>
  );
}
