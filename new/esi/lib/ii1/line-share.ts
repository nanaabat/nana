/** External share targets for Line identity cards. */

export type LineShareFormat = "wide" | "story";

export function linePermalink(lineId: string, origin?: string): string {
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : "https://tryesi.com");
  return `${base}/explore/line/l/${encodeURIComponent(lineId)}`;
}

export function lineShareImageUrl(lineId: string, format: LineShareFormat = "wide", origin?: string): string {
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : "https://tryesi.com");
  const q = format === "story" ? "?format=story" : "";
  return `${base}/api/ii1/lines/${encodeURIComponent(lineId)}/share-image${q}`;
}

export function buildLineShareLinks(input: {
  lineId: string;
  text: string;
  authorName?: string;
  origin?: string;
}) {
  const url = linePermalink(input.lineId, input.origin);
  const headline = input.authorName
    ? `${input.authorName} on Line · II.I`
    : "Line on II.I";
  const blurb = (input.text || "Process in motion").slice(0, 220);
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(`${blurb}\n\n${url}`);
  const encodedTitle = encodeURIComponent(headline);

  return {
    url,
    wideImage: lineShareImageUrl(input.lineId, "wide", input.origin),
    storyImage: lineShareImageUrl(input.lineId, "story", input.origin),
    x: `https://twitter.com/intent/tweet?text=${encodedText}`,
    threads: `https://www.threads.net/intent/post?text=${encodedText}`,
    reddit: `https://www.reddit.com/submit?url=${encodedUrl}&title=${encodedTitle}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
  };
}
