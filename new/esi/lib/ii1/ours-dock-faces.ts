import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";

/** Unique peer avatars for the Ours dock venn (circular, like Line). */
export function pickOursDockFaces(
  avatars: Array<string | null | undefined>,
  selfAvatar?: string | null,
  limit = 3,
): string[] {
  const self = sanitizeAvatarUrl(selfAvatar ?? null);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of avatars) {
    const url = sanitizeAvatarUrl(raw ?? null);
    if (!url || seen.has(url)) continue;
    if (self && url === self) continue;
    seen.add(url);
    out.push(url);
    if (out.length >= limit) return out;
  }
  if (out.length < 2 && self && !seen.has(self)) {
    out.unshift(self);
  }
  return out.slice(0, limit);
}
