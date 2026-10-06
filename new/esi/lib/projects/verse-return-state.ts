/**
 * Verse and Vous as you left them: loaded pages, filters, and scroll. Restored on
 * Back from a vault so the feed does not restart at the top with one page.
 */
const KEY = "esi-verse-return";
const MAX_AGE_MS = 30 * 60 * 1000;

export type VerseReturnState<Post, Mode, World> = {
  tab: string;
  posts: Post[];
  nextOffset: number | null;
  query: string;
  mode: Mode;
  world: World;
  scrollTop: number;
  at: number;
};

export function saveVerseReturn<Post, Mode, World>(
  state: Omit<VerseReturnState<Post, Mode, World>, "at">,
): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...state, at: Date.now() }));
  } catch {
    /* quota or private mode: Back just reloads the first page */
  }
}

export function readVerseReturn<Post, Mode, World>(
  tab: string,
): VerseReturnState<Post, Mode, World> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const state = JSON.parse(raw) as VerseReturnState<Post, Mode, World>;
    if (!state || state.tab !== tab || Date.now() - Number(state.at) > MAX_AGE_MS) return null;
    if (!Array.isArray(state.posts)) state.posts = [];
    return state;
  } catch {
    return null;
  }
}
