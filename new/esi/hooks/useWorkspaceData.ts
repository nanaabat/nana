"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { loadProjectsFromStorage } from "@/lib/client/projects-store";
import type { ActivityStats } from "@/components/activity/ActivityStatsRow";
import type { DayActivity } from "@/components/activity/ActivityHeatmap";
import type { ActivityLevel } from "@/lib/db/activity";
import type { ProjectWithMeta } from "@/types/project";

export function useWorkspaceData() {
  const [projects, setProjects] = useState<ProjectWithMeta[]>([]);
  const [activityStats, setActivityStats] = useState<ActivityStats>({
    mostActiveMonth: "—",
    mostActiveDay: "—",
    longestStreakDays: 0,
    currentStreakDays: 0,
  });
  const [activityTotal, setActivityTotal] = useState(0);
  const [activityDays, setActivityDays] = useState<DayActivity[]>([]);

  const refetchProjects = useCallback(async () => {
    try {
      const res = await fetch("/api/projects", { cache: "no-store", credentials: "include" });
      if (!res.ok) return;
      const list = (await res.json()) as ProjectWithMeta[];
      setProjects(list);
    } catch {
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
          setProjects((await res.json()) as ProjectWithMeta[]);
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

  const mockDays: DayActivity[] = useMemo(() => {
    const out: DayActivity[] = [];
    const anchor = new Date("2026-03-04T00:00:00.000Z");
    for (let i = 0; i < 365; i++) {
      const d = new Date(anchor);
      d.setUTCDate(d.getUTCDate() - i);
      const date = d.toISOString().slice(0, 10);
      if (!hasProjects) {
        out.push({ date, count: 0 });
      } else {
        const hash = Array.from(date).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
        out.push({ date, count: hash % 5 });
      }
    }
    return out.reverse();
  }, [hasProjects]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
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
        setActivityTotal(json.stats.activeDays);
        setActivityStats({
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
  }, [hasProjects]);

  const heatmapDays = hasProjects && activityDays.length > 0 ? activityDays : mockDays;

  return {
    projects,
    hasProjects,
    refetchProjects,
    activityStats,
    activityTotal,
    activityDays: heatmapDays,
  };
}
