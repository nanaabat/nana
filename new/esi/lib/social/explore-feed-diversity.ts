/**
 * Interleave ranked feed so the same author / process does not stack.
 * Keeps score order when possible; skips ahead for diversity windows.
 */

type AuthorKeyed = {
  id: string;
  author?: { handle?: string } | null;
  processStamps?: unknown[] | null;
};

export function diversifyExploreFeed<T extends AuthorKeyed>(items: T[], windowSize = 4): T[] {
  if (items.length <= 2) return items;
  const pending = [...items];
  const out: T[] = [];
  const recentAuthors: string[] = [];

  while (pending.length > 0) {
    let pick = -1;
    for (let i = 0; i < pending.length; i++) {
      const handle = pending[i]!.author?.handle?.toLowerCase() ?? pending[i]!.id;
      if (!recentAuthors.includes(handle)) {
        pick = i;
        break;
      }
    }
    if (pick < 0) pick = 0;
    const next = pending.splice(pick, 1)[0]!;
    out.push(next);
    const handle = next.author?.handle?.toLowerCase() ?? next.id;
    recentAuthors.push(handle);
    if (recentAuthors.length > windowSize) recentAuthors.shift();
  }

  return out;
}
