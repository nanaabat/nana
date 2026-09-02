/** Phone bottom tabs. Order is the Instagram-style horizontal pager. Do not invent extra tabs. */

export const II1_PHONE_PAGER_TABS = [
  { id: "home", href: "/explore", label: "Ladder" },
  { id: "profile", href: "/explore/profile", label: "Profile" },
  { id: "messages", href: "/explore/line", label: "Line" },
  { id: "search", href: "/explore/search", label: "Search" },
  { id: "explore", href: "/explore/discover", label: "Chronicle" },
] as const;

export type Ii1PhonePagerTabId = (typeof II1_PHONE_PAGER_TABS)[number]["id"];

function normalizePhonePath(path: string): string {
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path;
}

/** Longest href first so `/explore/discover` never loses to `/explore`. */
function phonePagerTabsLongestFirst() {
  return [...II1_PHONE_PAGER_TABS].sort((a, b) => b.href.length - a.href.length);
}

/**
 * Exact phone pager root only (Ladder · Profile · Line · Search · Chronicle).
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
 * Ladder `/explore` is exact-only so Chronicle `/explore/discover` is not Ladder.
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
