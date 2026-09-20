/** Phone bottom tabs. Order is the Instagram-style horizontal pager. Do not invent extra tabs. */

export const II1_PHONE_PAGER_TABS = [
  { id: "home", href: "/explore", label: "Wine" },
  { id: "profile", href: "/explore/profile", label: "Mine" },
  { id: "messages", href: "/explore/line", label: "Line" },
  { id: "search", href: "/explore/search", label: "Pine" },
  { id: "explore", href: "/explore/discover", label: "Dine" },
] as const;

export type Ii1PhonePagerTabId = (typeof II1_PHONE_PAGER_TABS)[number]["id"];

/** Query value for Line-style shell URLs (`/explore?tab=`). Home clears the param. */
export const II1_PHONE_TAB_QUERY: Record<Ii1PhonePagerTabId, string | null> = {
  home: null,
  profile: "mine",
  messages: "line",
  search: "pine",
  explore: "dine",
};

function normalizePhonePath(path: string): string {
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path;
}

/** Longest href first so `/explore/discover` never loses to `/explore`. */
function phonePagerTabsLongestFirst() {
  return [...II1_PHONE_PAGER_TABS].sort((a, b) => b.href.length - a.href.length);
}

/**
 * Exact phone pager root only (Wine, Mine, Line, Pine, Dine).
 * Nested routes return null so soft-nav treats them as hard hops when needed.
 */
export function phonePagerRootId(
  path: string | null | undefined,
): Ii1PhonePagerTabId | null {
  if (!path) return null;
  const normalized = normalizePhonePath(path);
  for (const tab of phonePagerTabsLongestFirst()) {
    if (normalized === tab.href) return tab.id;
  }
  return null;
}

/**
 * Tab id for keep-alive panels: exact root or nested under that root.
 * Wine `/explore` is exact-only so Dine `/explore/discover` is not Wine.
 */
export function phonePagerTabIdFromPath(
  path: string | null | undefined,
): Ii1PhonePagerTabId | null {
  if (!path) return null;
  const normalized = normalizePhonePath(path);
  for (const tab of phonePagerTabsLongestFirst()) {
    if (tab.href === "/explore") {
      if (normalized === "/explore") return tab.id;
      continue;
    }
    if (normalized === tab.href || normalized.startsWith(`${tab.href}/`)) {
      return tab.id;
    }
  }
  return null;
}

/** Parse `?tab=` on the Explore shell (Line dock pattern). */
export function phonePagerTabIdFromSearch(
  search: string | null | undefined,
): Ii1PhonePagerTabId | null {
  if (!search) return null;
  const raw = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  ).get("tab");
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  if (key === "home" || key === "wine" || key === "here" || key === "now" || key === "ladder") {
    return "home";
  }
  if (key === "profile" || key === "mine") return "profile";
  if (key === "line" || key === "messages" || key === "inbox") return "messages";
  if (key === "search" || key === "pine" || key === "ours") return "search";
  if (
    key === "dine" ||
    key === "how" ||
    key === "then" ||
    key === "chronicle" ||
    key === "discover" ||
    key === "explore"
  ) {
    return "explore";
  }
  return null;
}

/**
 * Line-style shell href: stay on `/explore`, flip `?tab=` only.
 * Path never becomes `/explore/profile` on a dock tap.
 */
export function phoneTabShellHref(id: Ii1PhonePagerTabId): string {
  const q = II1_PHONE_TAB_QUERY[id];
  return q ? `/explore?tab=${q}` : "/explore";
}

/** True for the five tab rooms (path roots or `/explore?tab=`). Create / settings are not rooms. */
export function isPhonePagerShellPath(path: string | null | undefined): boolean {
  if (!path) return false;
  const normalized = normalizePhonePath(path);
  if (normalized === "/explore") return true;
  return phonePagerRootId(normalized) != null;
}

/** Prefer query tab on `/explore`, else path classification. */
export function phonePagerTabIdFromLocation(
  path: string | null | undefined,
  search?: string | null,
): Ii1PhonePagerTabId | null {
  const normalized = path ? normalizePhonePath(path) : "";
  if (normalized === "/explore") {
    return phonePagerTabIdFromSearch(search) ?? "home";
  }
  return phonePagerTabIdFromPath(path);
}

export function phonePagerIndex(id: string | null | undefined): number {
  if (!id) return -1;
  return II1_PHONE_PAGER_TABS.findIndex((tab) => tab.id === id);
}

export function phonePagerTabAt(index: number) {
  if (index < 0 || index >= II1_PHONE_PAGER_TABS.length) return null;
  return II1_PHONE_PAGER_TABS[index] ?? null;
}

export function adjacentPhonePagerTab(
  id: string | null | undefined,
  direction: -1 | 1,
) {
  const index = phonePagerIndex(id);
  if (index < 0) return null;
  return phonePagerTabAt(index + direction);
}
