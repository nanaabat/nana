/** External share targets for Line identity cards. */

import { lineUsesShortPermalinks } from "@/lib/ii1/line-domain";
import { publicWebShareOrigin } from "@/lib/social/share-links";

export type LineShareFormat = "wide" | "story";

export function linePermalink(lineId: string, origin?: string): string {
  const base = origin ?? publicWebShareOrigin();
  if (lineUsesShortPermalinks(base)) {
    return `${base}/${encodeURIComponent(lineId)}`;
  }
  return `${base}/explore/line/l/${encodeURIComponent(lineId)}`;
}

/** Permalink for an entire chain (opens feed with root focused). */
export function lineChainPermalink(rootLineId: string, origin?: string): string {
  const base = origin ?? publicWebShareOrigin();
  if (lineUsesShortPermalinks(base)) {
    return `${base}/${encodeURIComponent(rootLineId)}?chain=1`;
  }
  return `${base}/explore/line?line=${encodeURIComponent(rootLineId)}&chain=1`;
}

export function lineShareImageUrl(lineId: string, format: LineShareFormat = "wide", origin?: string): string {
  /* Card PNGs are fetched by the signed-in browser, not by Instagram's crawler. */
  const appOrigin =
    origin ??
    (typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_SITE_URL?.trim() || publicWebShareOrigin());
  const q = format === "story" ? "?format=story" : "";
  return `${appOrigin.replace(/\/$/, "")}/api/ii1/lines/${encodeURIComponent(lineId)}/share-image${q}`;
}

export function buildLineShareLinks(input: {
  lineId: string;
  text: string;
  authorName?: string;
  authorHandle?: string;
  rootLineId?: string | null;
  origin?: string;
}) {
  const shareOrigin = publicWebShareOrigin(input.origin);
  const url = linePermalink(input.lineId, shareOrigin);
  const chainUrl =
    input.rootLineId && input.rootLineId !== input.lineId
      ? lineChainPermalink(input.rootLineId, shareOrigin)
      : lineChainPermalink(input.lineId, shareOrigin);
  const handle = input.authorHandle ? `@${input.authorHandle.replace(/^@/, "")}` : null;
  const headline = handle
    ? `${handle} on Line · II.I`
    : input.authorName
      ? `${input.authorName} on Line · II.I`
      : "Line on II.I";
  const blurb = (input.text || "Process in motion").slice(0, 220);
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(`${blurb}\n\n${url}`);
  const encodedTitle = encodeURIComponent(headline);

  return {
    url,
    chainUrl,
    wideImage: lineShareImageUrl(input.lineId, "wide", input.origin),
    storyImage: lineShareImageUrl(input.lineId, "story", input.origin),
    x: `https://twitter.com/intent/tweet?text=${encodedText}`,
    threads: `https://www.threads.net/intent/post?text=${encodedText}`,
    reddit: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedTitle}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
  };
}
