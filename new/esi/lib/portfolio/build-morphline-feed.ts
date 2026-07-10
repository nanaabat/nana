import type { ProfileMoment } from "@/types/profile";
import { buildMorphlineThreads, type MorphlineThread } from "@/lib/portfolio/build-morphline-threads";
import type { IiiViewRatioId } from "@/lib/copy/ii-i-ratios";

/** One card in a flat newest-first list (used if needed elsewhere). */
export type MorphlineFeedItem = {
  event: ProfileMoment;
  threadId: string;
  threadTitle: string;
  projectId?: string;
  viewRatio: IiiViewRatioId;
  linksUp: boolean;
  linksDown: boolean;
  thread: MorphlineThread;
};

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
        projectId: thread.projectId,
        viewRatio: thread.viewRatio,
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
