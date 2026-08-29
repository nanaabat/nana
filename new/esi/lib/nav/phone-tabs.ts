/** Phone bottom tabs. Order is the Instagram-style horizontal pager. Do not invent extra tabs. */

export const II1_PHONE_PAGER_TABS = [
  { id: "home", href: "/explore", label: "Ladder" },
  { id: "profile", href: "/explore/profile", label: "Profile" },
  { id: "messages", href: "/explore/line", label: "Line" },
  { id: "search", href: "/explore/search", label: "Search" },
  { id: "explore", href: "/explore/discover", label: "Chronicle" },
] as const;

export type Ii1PhonePagerTabId = (typeof II1_PHONE_PAGER_TABS)[number]["id"];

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
