import type { ProfileMoment } from "@/types/profile";
import { isSyntheticProjectMoment } from "@/lib/portfolio/build-public-feed";

/** One continuous process thread — events linked under the same thing. */
export type MorphlineThread = {
  id: string;
  title: string;
  projectId?: string;
  /** Oldest → newest so the line reads as becoming */
  events: ProfileMoment[];
  latestAt: string;
};

/**
 * Group public moments into linked process threads.
 * Same projectId = same thread. Standalone moments stay their own short threads
 * (or a shared "Along the way" thread when they have no project).
 */
export function buildMorphlineThreads(moments: ProfileMoment[]): MorphlineThread[] {
  const byKey = new Map<string, ProfileMoment[]>();

  for (const m of moments) {
    if (m.visibility === "private") continue;
    const key = m.projectId
      ? `project:${m.projectId}`
      : isSyntheticProjectMoment(m.id)
        ? `project:${m.projectId ?? m.id}`
        : `moment:${m.id}`;
    const list = byKey.get(key) ?? [];
    list.push(m);
    byKey.set(key, list);
  }

  // Fold lone non-project moments into one "Along the way" thread when there are several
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

    threads.push({
      id: key,
      title,
      projectId: sorted.find((e) => e.projectId)?.projectId,
      events: sorted,
      latestAt: latest.createdAt,
    });
  }

  // Newest activity first at thread level; inside each thread stays chronological
  return threads.sort((a, b) => b.latestAt.localeCompare(a.latestAt));
}
