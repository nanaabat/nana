import type { ProfileMoment } from "@/types/profile";
import { isSyntheticProjectMoment } from "@/lib/portfolio/build-public-feed";

/** Lane inside a process graph — finished/process work vs how they got there. */
export type MorphlineLane = "process" | "behind";

/** One continuous chain — same project/process, even across days. */
export type MorphlineThread = {
  id: string;
  title: string;
  projectId?: string;
  /** Full chronological line (oldest → newest) */
  events: ProfileMoment[];
  /** Work / finished / sketches / videos on the main process */
  processEvents: ProfileMoment[];
  /** Getting there — behind the scenes */
  behindEvents: ProfileMoment[];
  latestAt: string;
  /** Distinct hue index for parallel chains on the same day */
  accentIndex: number;
};

export function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

export function laneForMoment(m: ProfileMoment): MorphlineLane {
  return m.kind === "behind" ? "behind" : "process";
}

/** Anything on the line: photo, video, drawing, vault, live, BTS. */
export function mediaKindLabel(m: ProfileMoment): string {
  if (m.kind === "behind") return "Behind";
  if (m.kind === "live") return "Live";
  if (m.kind === "project" || isSyntheticProjectMoment(m.id)) return "Timeline";
  if (m.mediaKind === "video") return "Video";
  if (m.mediaUrl) return "Image";
  return "Moment";
}

/**
 * Group public moments into linked process chains.
 *
 * Same projectId = same chain forever (Project A today + Project A later = one list).
 * Project B the same day = a different chain. Never merge A into B by calendar day.
 */
export function buildMorphlineThreads(moments: ProfileMoment[]): MorphlineThread[] {
  const byKey = new Map<string, ProfileMoment[]>();

  for (const m of moments) {
    if (m.visibility === "private") continue;
    const key = m.projectId
      ? `project:${m.projectId}`
      : isSyntheticProjectMoment(m.id) && m.projectId
        ? `project:${m.projectId}`
        : `moment:${m.id}`;
    const list = byKey.get(key) ?? [];
    list.push(m);
    byKey.set(key, list);
  }

  // Several unattached moments → one soft "Along the way" chain (still not mixed into projects)
  const loneKeys = [...byKey.keys()].filter((k) => k.startsWith("moment:"));
  if (loneKeys.length > 1) {
    const along: ProfileMoment[] = [];
    for (const k of loneKeys) {
      along.push(...(byKey.get(k) ?? []));
      byKey.delete(k);
    }
    byKey.set("along", along);
  }

  const threads: MorphlineThread[] = [];
  let accent = 0;
  for (const [key, events] of byKey) {
    const sorted = [...events].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const latest = sorted[sorted.length - 1]!;
    const projectTitle = sorted.find((e) => e.projectTitle)?.projectTitle;
    const title =
      key === "along"
        ? "Along the way"
        : projectTitle ||
          sorted.find((e) => e.caption.trim())?.caption.trim().slice(0, 48) ||
          "Process";

    const processEvents = sorted.filter((e) => laneForMoment(e) === "process");
    const behindEvents = sorted.filter((e) => laneForMoment(e) === "behind");

    threads.push({
      id: key,
      title,
      projectId: sorted.find((e) => e.projectId)?.projectId,
      events: sorted,
      processEvents: processEvents.length > 0 ? processEvents : sorted,
      behindEvents,
      latestAt: latest.createdAt,
      accentIndex: accent++ % 5,
    });
  }

  return threads.sort((a, b) => b.latestAt.localeCompare(a.latestAt));
}

/** Same calendar day can host many chains — used only for labels, never for grouping. */
export function threadsActiveOnDay(threads: MorphlineThread[], day: string): MorphlineThread[] {
  return threads.filter((t) => t.events.some((e) => dayKey(e.createdAt) === day));
}
