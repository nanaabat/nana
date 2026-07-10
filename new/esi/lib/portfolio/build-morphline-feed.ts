import type { ProfileMoment } from "@/types/profile";
import {
  buildMorphlineThreads,
  type MorphlineThread,
} from "@/lib/portfolio/build-morphline-threads";

/** One card in the social Morphline feed (newest first). */
export type MorphlineFeedItem = {
  event: ProfileMoment;
  threadId: string;
  threadTitle: string;
  accentIndex: number;
  projectId?: string;
  /** Shares a process chain with the card above (newer) — show lightning up */
  linksUp: boolean;
  /** Shares a process chain with the card below (older) — show lightning down */
  linksDown: boolean;
  thread: MorphlineThread;
};

/**
 * Social feed order (newest → oldest) while preserving process chains.
 * Lightning only between neighbors that belong to the same process.
 */
export function buildMorphlineFeed(moments: ProfileMoment[]): MorphlineFeedItem[] {
  const threads = buildMorphlineThreads(moments);
  const byId = new Map(threads.map((t) => [t.id, t]));

  const flat: Omit<MorphlineFeedItem, "linksUp" | "linksDown">[] = [];
  for (const thread of threads) {
    for (const event of thread.events) {
      flat.push({
        event,
        threadId: thread.id,
        threadTitle: thread.title,
        accentIndex: thread.accentIndex,
        projectId: thread.projectId,
        thread,
      });
    }
  }

  flat.sort((a, b) => b.event.createdAt.localeCompare(a.event.createdAt));

  return flat.map((item, index) => {
    const newer = flat[index - 1];
    const older = flat[index + 1];
    return {
      ...item,
      thread: byId.get(item.threadId)!,
      linksUp: Boolean(newer && newer.threadId === item.threadId),
      linksDown: Boolean(older && older.threadId === item.threadId),
    };
  });
}
