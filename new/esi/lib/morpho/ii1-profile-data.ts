/** Build II.I profile chronicle UI from real pulse / projects / moments. */

import type { PublicProjectSummary } from "@/lib/portfolio/build-public-feed";
import type { ProfileMoment, PublicPulseSummary } from "@/types/profile";
import type {
  Ii1ChronicleActivity,
  Ii1ChronicleYear,
  Ii1PinnedProject,
} from "@/lib/morpho/ii1-profile-chronicle";
import { publicVaultDetailsHref } from "@/lib/projects/public-vault-href";

const ACCENT = "#f5f5f5";

export const PIN_GRID_MAX = 6;

/** Stored in `pinned_project_ids` so an explicit empty pin set survives reload (DB default is `{}`). */
export const PINS_CLEARED_SENTINEL = "__pins_cleared__";

/** Decode DB pin ids: null = never customized (soft default); [] = explicitly none. */
export function decodePinnedProjectIds(stored?: string[] | null): string[] | null {
  if (stored == null || stored.length === 0) return null;
  if (stored.length === 1 && stored[0] === PINS_CLEARED_SENTINEL) return [];
  return stored.filter((id) => id !== PINS_CLEARED_SENTINEL).slice(0, PIN_GRID_MAX);
}

/** Encode pin ids for PATCH /api/profile. */
export function encodePinnedProjectIds(pinIds: string[] | null): string[] {
  if (pinIds == null) return [];
  if (pinIds.length === 0) return [PINS_CLEARED_SENTINEL];
  return pinIds.filter((id) => id !== PINS_CLEARED_SENTINEL).slice(0, PIN_GRID_MAX);
}

/**
 * Build pin cards for the profile grid.
 * - null / undefined: soft-default to the first projects (new profiles, never customized).
 * - array (including empty): show only those projects, in pin order. Empty array = no pins.
 */
export function projectsToPins(
  projects: PublicProjectSummary[],
  pinnedIds?: string[] | null,
  ownerHandle?: string | null,
  opts?: { max?: number },
): Ii1PinnedProject[] {
  const ordered =
    pinnedIds == null
      ? projects
      : pinnedIds
          .map((id) => projects.find((p) => p.id === id))
          .filter((p): p is PublicProjectSummary => Boolean(p));

  const max = opts?.max ?? PIN_GRID_MAX;
  return ordered.slice(0, max).map((p) => {
    const isFork = Boolean(p.forkParentId);
    const visibility = p.visibility ?? "public";
    const host = p.forkHostTool?.trim();
    let description =
      p.state_count > 0
        ? `${p.state_count} moment${p.state_count === 1 ? "" : "s"} on the timeline`
        : visibility === "public"
          ? "Public vault on II.I"
          : "Your fork (only you can see this until you make it public)";
    if (isFork && host) {
      description =
        p.openExactReady
          ? `Fork · open in ${host}${p.state_count > 0 ? ` · ${p.state_count} seals` : ""}`
          : `Fork · tip copy on file; open ${host} from the vault when ready`;
    } else if (isFork) {
      description =
        p.state_count > 0
          ? `Fork · ${p.state_count} moment${p.state_count === 1 ? "" : "s"} on the timeline`
          : "Fork of another vault";
    }

    return {
      id: p.id,
      name: p.slug || p.title.toLowerCase().replace(/\s+/g, "-"),
      description,
      kind: isFork ? "Fork" : "Project",
      accent: ACCENT,
      meta: `${p.state_count} seal${p.state_count === 1 ? "" : "s"}`,
      href: publicVaultDetailsHref({
        handle: ownerHandle,
        vaultId: p.id,
        slug: p.slug,
        visibility,
      }),
      visibility,
      isFork,
      forkHostTool: p.forkHostTool ?? null,
      openExactReady: Boolean(p.openExactReady),
      cover_preview_url: p.cover_preview_url ?? null,
      cover_media_kind: p.cover_media_kind === "video" ? "video" : p.cover_media_kind === "image" ? "image" : null,
      views: Number(p.public_page_visits ?? 0) || 0,
      likes: Number(p.star_count ?? 0) || 0,
      comments: Number(p.trace_count ?? 0) || 0,
      forks: Number(p.fork_count ?? p.forkCount ?? 0) || 0,
      saves: Number(p.share_count ?? 0) || 0,
    };
  });
}

function emptyHeatmap(): number[][] {
  return Array.from({ length: 53 }, () => Array.from({ length: 7 }, () => 0));
}

/** Map pulse day counts (0–4-ish) into a Jul→Jun heatmap grid for a calendar year. */
export function pulseToHeatmap(pulse: PublicPulseSummary | null | undefined, year: number): number[][] {
  const grid = emptyHeatmap();
  if (!pulse?.days?.length) return grid;

  // GitHub-style: weeks starting roughly from prior July through June of `year`
  // Simpler: map each day-of-year into week index within the year.
  for (const d of pulse.days) {
    const dt = new Date(`${d.date}T12:00:00Z`);
    if (dt.getUTCFullYear() !== year) continue;
    const start = Date.UTC(year, 0, 1);
    const dayOfYear = Math.floor((dt.getTime() - start) / 86400000);
    const week = Math.min(52, Math.floor(dayOfYear / 7));
    const dow = dt.getUTCDay();
    const level = Math.max(0, Math.min(4, Number(d.count) || 0));
    grid[week][dow] = Math.max(grid[week][dow], level);
  }
  return grid;
}

/** Public Pulse year rail starts at product launch; advances with the calendar. */
export const PULSE_YEAR_START = 2026;

/** Years from {@link PULSE_YEAR_START} through `max(currentYear, start)`, newest first. */
export function pulseYearOptions(now = new Date().getFullYear()): number[] {
  const end = Math.max(now, PULSE_YEAR_START);
  const years: number[] = [];
  for (let y = end; y >= PULSE_YEAR_START; y--) years.push(y);
  return years;
}

export function yearsFromPulse(
  pulse: PublicPulseSummary | null | undefined,
  moments: ProfileMoment[],
  projects: PublicProjectSummary[],
): number[] {
  const years = new Set(pulseYearOptions());
  for (const d of pulse?.days ?? []) {
    const y = new Date(`${d.date}T12:00:00Z`).getUTCFullYear();
    if (y >= PULSE_YEAR_START) years.add(y);
  }
  for (const m of moments) {
    const y = new Date(m.createdAt).getFullYear();
    if (y >= PULSE_YEAR_START) years.add(y);
  }
  for (const p of projects) {
    if (!p.last_state_at) continue;
    const y = new Date(p.last_state_at).getFullYear();
    if (y >= PULSE_YEAR_START) years.add(y);
  }
  return [...years].sort((a, b) => b - a);
}

export function buildChronicleYear(input: {
  year: number;
  pulse: PublicPulseSummary | null | undefined;
  moments: ProfileMoment[];
  projects: PublicProjectSummary[];
}): Ii1ChronicleYear {
  const { year, pulse, moments, projects } = input;
  const heatmap = pulseToHeatmap(pulse, year);
  const contributions =
    pulse?.days
      ?.filter((d) => new Date(`${d.date}T12:00:00Z`).getUTCFullYear() === year)
      .reduce((n, d) => n + (Number(d.events) || Number(d.count) || 0), 0) ??
    moments.filter((m) => new Date(m.createdAt).getFullYear() === year).length;

  const yearMoments = moments
    .filter((m) => new Date(m.createdAt).getFullYear() === year)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const yearProjects = projects.filter(
    (p) => p.last_state_at && new Date(p.last_state_at).getFullYear() === year,
  );

  const activity: Ii1ChronicleActivity[] = [];

  if (yearMoments.length > 0) {
    activity.push({
      id: `commits-${year}`,
      kind: "commits",
      summary: `Published ${yearMoments.length} process moment${yearMoments.length === 1 ? "" : "s"}`,
      detail: `@profile / feed`,
      bar: Math.min(100, 20 + yearMoments.length * 8),
    });
  }

  for (const m of yearMoments.slice(0, 4)) {
    activity.push({
      id: `pub-${m.id}`,
      kind: "publish",
      summary: m.kind === "behind" ? "Behind-the-scenes seal" : "Published to feed",
      title: m.projectTitle || m.caption.slice(0, 64) || "Moment",
      body: m.caption || "Process on II.I",
      delta: m.mediaKind === "video" ? "video" : m.mediaUrl ? "media" : "+1",
    });
  }

  if (yearProjects.length > 0) {
    activity.push({
      id: `agg-${year}`,
      kind: "aggregate",
      summary: `${yearProjects.length} public project${yearProjects.length === 1 ? "" : "s"} active`,
      badges: yearProjects.slice(0, 3).map((p) => p.title),
    });
  }

  if (activity.length === 0) {
    activity.push({
      id: `empty-${year}`,
      kind: "aggregate",
      summary: "No public process yet this year",
      badges: ["start a post"],
    });
  }

  return {
    year,
    contributions: Math.max(contributions, yearMoments.length),
    heatmap,
    activityMonth: String(year),
    activity,
  };
}

export function demoPinsNeutral(): Ii1PinnedProject[] {
  return [
    {
      id: "pin-fda",
      name: "march-fda-portfolio",
      description: "MArch I FDA book: flip spreads, scrub process seals",
      kind: "Portfolio",
      accent: ACCENT,
      meta: "40 pages",
      views: 42,
      likes: 8,
      comments: 3,
      forks: 2,
      saves: 1,
    },
    {
      id: "pin-pavilion",
      name: "isolation-pavilion",
      description: "Brutal form · silent material · built to observe",
      kind: "Architecture",
      accent: ACCENT,
      meta: "5 seals",
      views: 12,
      likes: 2,
    },
    {
      id: "pin-atelier",
      name: "atelier-morphline",
      description: "Couture merge: dresses × shoes on one line",
      kind: "Fashion",
      accent: ACCENT,
      meta: "4 seals",
      views: 6,
      likes: 1,
    },
    {
      id: "pin-game",
      name: "neo-world-scrub",
      description: "Rewind v40 → v80 while keeping the line readable",
      kind: "Game",
      accent: ACCENT,
      meta: "scrub",
      views: 18,
      likes: 4,
      forks: 1,
    },
    {
      id: "pin-chapters",
      name: "timorph-chapters",
      description: "Fork · inherit · rejoin story format",
      kind: "Story",
      accent: ACCENT,
      meta: "3 chapters",
      views: 4,
    },
    {
      id: "pin-process",
      name: "public-process",
      description: "II.I process board: horizontal time, vertical BTS",
      kind: "Process",
      accent: ACCENT,
      meta: "12 process",
      views: 9,
      likes: 2,
    },
  ];
}
