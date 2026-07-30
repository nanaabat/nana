import { isBetaLoungeKind } from "@/lib/beta/lounge-kinds";

export type BetaLoungeFeedKey = string;

export function customChannelKey(slug: string): string {
  return `custom:${slug}`;
}

export function dmFeedKey(threadId: string): string {
  return `dm:${threadId}`;
}

export function parseCustomSlug(feedKey: string): string | null {
  if (!feedKey.startsWith("custom:")) return null;
  const slug = feedKey.slice(7);
  return /^[a-z0-9-]{2,48}$/.test(slug) ? slug : null;
}

export function parseDmThreadId(feedKey: string): string | null {
  if (!feedKey.startsWith("dm:")) return null;
  const id = feedKey.slice(3);
  return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

export function isBetaLoungeFeedKey(value: string): boolean {
  if (isBetaLoungeKind(value)) return true;
  if (parseCustomSlug(value)) return true;
  if (parseDmThreadId(value)) return true;
  return false;
}

export function slugifyChannelLabel(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}
