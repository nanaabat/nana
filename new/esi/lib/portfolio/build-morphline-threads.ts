import type { ProfileMoment } from "@/types/profile";
import { isSyntheticProjectMoment } from "@/lib/portfolio/build-public-feed";
import {
  resolveProcessRatio,
  type IiiViewRatioId,
} from "@/lib/copy/ii-i-ratios";

/** Lane inside a process — work vs how they got there. */
export type MorphlineLane = "process" | "behind";

/** One continuous process — same project forever, even across days. */
export type MorphlineThread = {
  id: string;
  title: string;
  projectId?: string;
  events: ProfileMoment[];
  processEvents: ProfileMoment[];
  behindEvents: ProfileMoment[];
  latestAt: string;
  /** Locked II.I frame for every view in this process */
  viewRatio: IiiViewRatioId;
};

export function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

export function laneForMoment(m: ProfileMoment): MorphlineLane {
  return m.kind === "behind" ? "behind" : "process";
}

export function mediaKindLabel(m: ProfileMoment): string {
  if (m.kind === "behind") return "Behind";
  if (m.kind === "live") return "Live";
  if (m.kind === "project" || isSyntheticProjectMoment(m.id)) return "Time machine";
  if (m.mediaKind === "pdf") return "Booklet";
  if (m.mediaKind === "video") return "Video";
  if (m.mediaUrl) return "Image";
  return "Moment";
}

/**
 * Group public moments into process chains.
 * Same projectId = same chain. Ratio locks from the first big media on that process.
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
    const viewRatio = resolveProcessRatio(sorted.map((e) => e.viewRatio));

    threads.push({
      id: key,
      title,
      projectId: sorted.find((e) => e.projectId)?.projectId,
      events: sorted,
      processEvents: processEvents.length > 0 ? processEvents : sorted,
      behindEvents,
      latestAt: latest.createdAt,
      viewRatio,
    });
  }

  return threads.sort((a, b) => b.latestAt.localeCompare(a.latestAt));
}

export function threadsActiveOnDay(threads: MorphlineThread[], day: string): MorphlineThread[] {
  return threads.filter((t) => t.events.some((e) => dayKey(e.createdAt) === day));
}
