import { createSupabaseServerClient } from "@/lib/db/server";
import { countOooMomentsByDayForUser } from "@/lib/db/ooo-moments";

export type ActivityLevel = 0 | 1 | 2 | 3;

export type ActivityDayLevel = {
  date: string; // YYYY-MM-DD (UTC)
  level: ActivityLevel;
  /** Raw count (commits + project creations) for tooltips */
  events?: number;
};

export type ActivitySummaryBeta = {
  range: { start_date: string; end_date: string };
  days: ActivityDayLevel[];
  stats: {
    activeDays: number;
    mostActiveDay: { date: string | null; level: ActivityLevel };
    mostActiveMonth: { month: string | null; level: ActivityLevel };
    currentStreakDays: number;
    longestStreakDays: number;
  };
};

function toIsoDateUTC(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDaysUTC(date: Date, days: number): Date {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function monthKey(dateIso: string): string {
  return dateIso.slice(0, 7); // YYYY-MM
}

function computeStreaks(days: ActivityDayLevel[]): {
  currentStreakDays: number;
  longestStreakDays: number;
} {
  let longest = 0;
  let currentRun = 0;
  for (const day of days) {
    const isActive = day.level > 0;
    if (isActive) {
      currentRun += 1;
      longest = Math.max(longest, currentRun);
    } else {
      currentRun = 0;
    }
  }

  // current streak is the tail run
  let tail = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].level > 0) tail += 1;
    else break;
  }

  return { currentStreakDays: tail, longestStreakDays: longest };
}

function bucketToLevel(count: number, max: number): ActivityLevel {
  if (count <= 0 || max <= 0) return 0;
  const ratio = count / max;
  if (ratio >= 0.75) return 3;
  if (ratio >= 0.5) return 2;
  if (ratio >= 0.25) return 1;
  return 1;
}

/**
 * Returns a beta-hardened activity summary:
 * - days contain levels (0-3), not raw counts
 * - computed from `states.created_at` (commits) plus `projects.created_at` for the signed-in user (UTC)
 */
export async function getActivitySummaryBeta(params?: {
  start_date?: string; // YYYY-MM-DD
  end_date?: string; // YYYY-MM-DD
  project_id?: string;
  state_type?: "commit" | "draft" | "all";
  /** When set, project creations on that day count toward the heatmap (alongside commits). */
  userId?: string;
}): Promise<ActivitySummaryBeta> {
  const supabase = await createSupabaseServerClient();

  const end = params?.end_date ? new Date(`${params.end_date}T00:00:00.000Z`) : new Date();
  const endDate = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  const startDate = params?.start_date
    ? new Date(`${params.start_date}T00:00:00.000Z`)
    : addDaysUTC(endDate, -364);

  const startIso = toIsoDateUTC(startDate);
  const endIso = toIsoDateUTC(endDate);

  // Build contiguous day keys
  const dayKeys: string[] = [];
  for (let d = new Date(startDate); d <= endDate; d = addDaysUTC(d, 1)) {
    dayKeys.push(toIsoDateUTC(d));
  }

  // Query states in range
  // Note: we pull minimal fields and aggregate in JS to avoid SQL portability issues.
  let query = supabase
    .from("states")
    .select("created_at, state_type, project_id")
    .gte("created_at", `${startIso}T00:00:00.000Z`)
    .lte("created_at", `${endIso}T23:59:59.999Z`);

  if (params?.project_id) query = query.eq("project_id", params.project_id);
  if (params?.state_type && params.state_type !== "all") {
    query = query.eq("state_type", params.state_type);
  } else {
    // Phase 1 default: commits
    query = query.eq("state_type", "commit");
  }

  const { data, error } = await query;

  const countsByDay = new Map<string, number>();
  if (!error && data) {
    for (const row of data) {
      const iso = new Date(row.created_at).toISOString().slice(0, 10);
      countsByDay.set(iso, (countsByDay.get(iso) ?? 0) + 1);
    }
  }

  // Project creations (same weight as a commit for “you worked today”)
  if (params?.userId && !params?.project_id) {
    const { data: projs, error: projErr } = await supabase
      .from("projects")
      .select("created_at")
      .eq("owner_id", params.userId)
      .gte("created_at", `${startIso}T00:00:00.000Z`)
      .lte("created_at", `${endIso}T23:59:59.999Z`);
    if (!projErr && projs) {
      for (const row of projs) {
        const iso = new Date(row.created_at as string).toISOString().slice(0, 10);
        countsByDay.set(iso, (countsByDay.get(iso) ?? 0) + 1);
      }
    }

    // Rhino live capture → OOO moments (Vault pulse)
    const oooCounts = await countOooMomentsByDayForUser(params.userId, startIso, endIso);
    for (const [day, count] of oooCounts) {
      countsByDay.set(day, (countsByDay.get(day) ?? 0) + count);
    }

    // Main II.I process publishes (esi_profile_moments)
    const { data: ii1Moments, error: ii1Err } = await supabase
      .from("esi_profile_moments")
      .select("created_at")
      .eq("user_id", params.userId)
      .is("archived_at", null)
      .gte("created_at", `${startIso}T00:00:00.000Z`)
      .lte("created_at", `${endIso}T23:59:59.999Z`);
    if (!ii1Err && ii1Moments) {
      for (const row of ii1Moments) {
        const iso = new Date(row.created_at as string).toISOString().slice(0, 10);
        countsByDay.set(iso, (countsByDay.get(iso) ?? 0) + 1);
      }
    }

    // Line activity (esi_ii1_lines ships)
    const { data: lines, error: lineErr } = await supabase
      .from("esi_ii1_lines")
      .select("created_at")
      .eq("user_id", params.userId)
      .is("archived_at", null)
      .gte("created_at", `${startIso}T00:00:00.000Z`)
      .lte("created_at", `${endIso}T23:59:59.999Z`);
    if (!lineErr && lines) {
      for (const row of lines) {
        const iso = new Date(row.created_at as string).toISOString().slice(0, 10);
        countsByDay.set(iso, (countsByDay.get(iso) ?? 0) + 1);
      }
    }
  }

  if (error && countsByDay.size === 0) {
    return {
      range: { start_date: startIso, end_date: endIso },
      days: dayKeys.map((date) => ({ date, level: 0 })),
      stats: {
        activeDays: 0,
        mostActiveDay: { date: null, level: 0 },
        mostActiveMonth: { month: null, level: 0 },
        currentStreakDays: 0,
        longestStreakDays: 0,
      },
    };
  }

  const maxCount = Math.max(0, ...Array.from(countsByDay.values()));
  const days: ActivityDayLevel[] = dayKeys.map((date) => {
    const count = countsByDay.get(date) ?? 0;
    return {
      date,
      level: bucketToLevel(count, maxCount),
      events: count,
    };
  });

  const activeDays = days.reduce((acc, d) => acc + (d.level > 0 ? 1 : 0), 0);

  // most active day (level-based; stable tie-breaker = earliest date)
  let mostDay: { date: string | null; level: ActivityLevel } = { date: null, level: 0 };
  for (const d of days) {
    if (d.level > mostDay.level) mostDay = { date: d.date, level: d.level };
  }

  // most active month (sum levels as a proxy; MVP beta)
  const monthTotals = new Map<string, number>();
  for (const d of days) {
    const m = monthKey(d.date);
    monthTotals.set(m, (monthTotals.get(m) ?? 0) + d.level);
  }
  let mostMonth: { month: string | null; level: ActivityLevel } = { month: null, level: 0 };
  let bestMonthTotal = 0;
  for (const [m, total] of monthTotals) {
    if (total > bestMonthTotal) {
      bestMonthTotal = total;
      // convert month total to a 0-3 level (coarse)
      const level = bucketToLevel(total, bestMonthTotal);
      mostMonth = { month: m, level };
    }
  }

  const { currentStreakDays, longestStreakDays } = computeStreaks(days);

  return {
    range: { start_date: startIso, end_date: endIso },
    days,
    stats: {
      activeDays,
      mostActiveDay: mostDay,
      mostActiveMonth: mostMonth,
      currentStreakDays,
      longestStreakDays,
    },
  };
}

