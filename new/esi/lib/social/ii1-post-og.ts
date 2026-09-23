import { loadMomentsByIds } from "@/lib/db/profiles";
import { createSupabaseServiceRoleClient } from "@/lib/db/service-role";
import {
  decodeIi1S3MediaRef,
  ii1MediaS3Configured,
  isIi1S3MediaRef,
  signedIi1S3MediaGetUrl,
} from "@/lib/media/ii1-s3-media";
import { decodeMomentMediaRef } from "@/lib/media/moment-media-ref";
import { momentHasVisualContent } from "@/lib/morpho/moment-has-visual";
import { getIi1DemoPost } from "@/lib/morpho/moment-to-ii1";
import { objectStore } from "@/lib/storage/object-store";

const BUCKET = "moment-media";

export type Ii1PostOgPreview = {
  id: string;
  handle: string | null;
  caption: string;
  ogTitle: string;
  ogDescription: string;
  /** Short-lived fetch URL for composing the OG PNG. Do not put this in meta tags. */
  imageFetchUrl: string | null;
};

export function ii1PostOgTitle(handle: string | null | undefined): string {
  const h = (handle ?? "").replace(/^@+/g, "").trim();
  return h ? `@${h} on II.I` : "II.I";
}

/** OG raster cannot embed mp4. Skip video refs so X/IG DMs get a still or the branded card. */
export function isLikelyVideoMediaRef(raw: string): boolean {
  const value = raw.trim().toLowerCase();
  return /\.(mp4|mov|webm|m4v|m3u8)(\?|#|$)/.test(value) || value.includes("video%2f");
}

export type OgStillSelectors = {
  /** Prefer this carousel / film-strip index when set. */
  stillIndex?: number | null;
  /** Prefer this process stamp id when set. */
  stampId?: string | null;
  view?: "post" | "playstrip" | "process" | string | null;
};

export function pickOgStillRef(
  moment: {
    mediaUrl?: string;
    mediaSlides?: Array<{ url?: string | null }> | null;
    processStamps?: Array<{
      id?: string | null;
      faceMediaUrl?: string | null;
      options?: Array<{ mediaUrl?: string | null }>;
    }> | null;
  },
  selectors?: OgStillSelectors | null,
): string | null {
  const stillIndex =
    selectors?.stillIndex != null && selectors.stillIndex >= 0
      ? Math.floor(selectors.stillIndex)
      : null;
  const stampId = String(selectors?.stampId || "").trim();
  const view = String(selectors?.view || "").trim();

  if (stampId && moment.processStamps?.length) {
    const hit = moment.processStamps.find((s) => String(s?.id || "").trim() === stampId);
    if (hit) {
      const face = typeof hit.faceMediaUrl === "string" ? hit.faceMediaUrl.trim() : "";
      if (face && !isLikelyVideoMediaRef(face)) return face;
      for (const opt of hit.options ?? []) {
        const url = typeof opt?.mediaUrl === "string" ? opt.mediaUrl.trim() : "";
        if (url && !isLikelyVideoMediaRef(url)) return url;
      }
    }
  }

  if (stillIndex != null) {
    if ((view === "playstrip" || view === "post") && moment.mediaSlides?.length) {
      const slide = moment.mediaSlides[stillIndex];
      const url = typeof slide?.url === "string" ? slide.url.trim() : "";
      if (url && !isLikelyVideoMediaRef(url)) return url;
    }
    if (view === "process" && moment.processStamps?.length) {
      const stamp = moment.processStamps[stillIndex];
      const face = typeof stamp?.faceMediaUrl === "string" ? stamp.faceMediaUrl.trim() : "";
      if (face && !isLikelyVideoMediaRef(face)) return face;
    }
  }

  const refs: string[] = [];
  const cover = typeof moment.mediaUrl === "string" ? moment.mediaUrl.trim() : "";
  if (cover) refs.push(cover);
  for (const slide of moment.mediaSlides ?? []) {
    const url = typeof slide?.url === "string" ? slide.url.trim() : "";
    if (url) refs.push(url);
  }
  for (const stamp of moment.processStamps ?? []) {
    const face = typeof stamp.faceMediaUrl === "string" ? stamp.faceMediaUrl.trim() : "";
    if (face) refs.push(face);
    for (const opt of stamp.options ?? []) {
      const url = typeof opt.mediaUrl === "string" ? opt.mediaUrl.trim() : "";
      if (url) refs.push(url);
    }
  }
  return refs.find((ref) => !isLikelyVideoMediaRef(ref)) ?? null;
}

/** Absolute fetch URL for OG / share-card raster (Satori cannot load relative paths). */
export async function resolveOgImageFetchUrl(raw: string): Promise<string | null> {
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:")) {
    return raw;
  }
  if (raw.startsWith("/")) {
    const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
    return `${base}${raw}`;
  }
  const fromQuery = raw.startsWith("/api/moments/media")
    ? new URL(raw, "https://tryesi.com").searchParams.get("path")
    : null;
  const ref = (fromQuery || raw).trim();
  if (isIi1S3MediaRef(ref)) {
    if (!ii1MediaS3Configured()) return null;
    try {
      return await signedIi1S3MediaGetUrl(decodeIi1S3MediaRef(ref));
    } catch {
      return null;
    }
  }
  const storagePath = ref.startsWith("mm:") ? decodeMomentMediaRef(ref) : ref;
  if (!storagePath || storagePath.includes("..")) return null;
  const admin = createSupabaseServiceRoleClient();
  if (!admin) return null;
  const { data, error } = await objectStore(BUCKET).createSignedUrl(storagePath, 60 * 10);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

/** Public post fields X, Instagram DMs, and iMessage use to unfurl `/m/{id}`. */
export async function loadPublicMomentOgPreview(
  id: string,
  selectors?: OgStillSelectors | null,
): Promise<Ii1PostOgPreview | null> {
  const demo = getIi1DemoPost(id);
  if (demo) {
    const handle = demo.author?.handle?.replace(/^@/, "") || null;
    const caption = (demo.caption ?? "").trim();
    const stillIndex =
      selectors?.stillIndex != null && selectors.stillIndex >= 0
        ? Math.floor(selectors.stillIndex)
        : null;
    let still: string | null = null;
    if (stillIndex != null && demo.slides?.[stillIndex]?.url) {
      const u = demo.slides[stillIndex].url;
      if (u && !isLikelyVideoMediaRef(u)) still = u;
    }
    if (!still && selectors?.stampId && demo.process?.length) {
      const hit = demo.process.find((s) => s.id === selectors.stampId);
      const u = hit?.face?.url;
      if (u && !isLikelyVideoMediaRef(u)) still = u;
    }
    if (!still && stillIndex != null && demo.process?.[stillIndex]?.face?.url) {
      const u = demo.process[stillIndex].face.url;
      if (u && !isLikelyVideoMediaRef(u)) still = u;
    }
    if (!still) {
      still =
        [demo.main?.url, demo.process?.[0]?.face?.url, demo.pdfPages?.[0]]
          .filter((url): url is string => typeof url === "string" && url.trim().length > 0)
          .find((url) => !isLikelyVideoMediaRef(url)) ?? null;
    }
    const imageFetchUrl = still ? await resolveOgImageFetchUrl(still).catch(() => null) : null;
    return {
      id: demo.id,
      handle,
      caption,
      ogTitle: ii1PostOgTitle(handle),
      ogDescription: caption
        ? caption.slice(0, 160)
        : "Open this process on II.I. Look first. Sign in or Sign up to love, comment, Fork, and follow.",
      imageFetchUrl,
    };
  }

  const [moment] = await loadMomentsByIds([id]);
  if (!moment || moment.visibility !== "public") return null;
  if (
    !momentHasVisualContent({
      mediaUrl: moment.mediaUrl,
      mediaSlides: moment.mediaSlides,
      processStamps: moment.processStamps,
    })
  ) {
    return null;
  }

  const handle = moment.author?.handle?.replace(/^@/, "") || null;
  const caption = (moment.caption ?? "").trim();
  const ogTitle = ii1PostOgTitle(handle);
  const ogDescription = caption
    ? caption.slice(0, 160)
    : "Open this process on II.I. Look first. Sign in or Sign up to love, comment, Fork, and follow.";
  const ref = pickOgStillRef(moment, selectors);
  const imageFetchUrl = ref ? await resolveOgImageFetchUrl(ref).catch(() => null) : null;

  return { id: moment.id, handle, caption, ogTitle, ogDescription, imageFetchUrl };
}
