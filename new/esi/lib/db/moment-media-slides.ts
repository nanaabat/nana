import type { MomentMediaKind } from "@/types/profile";

export type MomentMediaSlide = {
  url: string;
  mediaKind: MomentMediaKind;
  sortOrder: number;
};

const MAX_SLIDES = 10;

export function parseMediaSlides(raw: unknown): MomentMediaSlide[] {
  if (!Array.isArray(raw)) return [];
  const out: MomentMediaSlide[] = [];
  for (let i = 0; i < raw.length && out.length < MAX_SLIDES; i++) {
    const row = raw[i];
    if (!row || typeof row !== "object") continue;
    const o = row as Record<string, unknown>;
    const url = typeof o.url === "string" ? o.url.trim() : "";
    if (!url) continue;
    const kindRaw = String(o.mediaKind ?? o.media_kind ?? "photo").toLowerCase();
    const mediaKind: MomentMediaKind = kindRaw === "video" ? "video" : "photo";
    const sortOrder =
      typeof o.sortOrder === "number"
        ? o.sortOrder
        : typeof o.sort_order === "number"
          ? o.sort_order
          : out.length;
    out.push({ url, mediaKind, sortOrder });
  }
  return out.sort((a, b) => a.sortOrder - b.sortOrder);
}

export function slidesToJson(slides: MomentMediaSlide[]): MomentMediaSlide[] {
  return slides.slice(0, MAX_SLIDES).map((s, i) => ({
    url: s.url,
    mediaKind: s.mediaKind,
    sortOrder: i,
  }));
}

export function primaryFromSlides(slides: MomentMediaSlide[]): {
  mediaUrl?: string;
  mediaKind?: MomentMediaKind;
} {
  const first = slides[0];
  if (!first) return {};
  return { mediaUrl: first.url, mediaKind: first.mediaKind };
}
