/** Build share destinations for an II.I post permalink. */

export type ShareChannel =
  | "copy"
  | "native"
  | "whatsapp"
  | "linkedin"
  | "twitter"
  | "instagram_story";

export type ShareTarget = {
  channel: ShareChannel;
  label: string;
  /** Absolute URL to open, or null when the client should copy / native-share. */
  href: string | null;
};

export function buildPostPermalink(origin: string, handle: string, postId: string): string {
  const base = origin.replace(/\/$/, "");
  const h = handle.replace(/^@/, "").trim();
  return `${base}/u/${encodeURIComponent(h)}#ii1-post-${encodeURIComponent(postId)}`;
}

export function buildShareTargets(permalink: string, caption?: string): ShareTarget[] {
  const text = (caption ?? "").trim().slice(0, 180);
  const encodedUrl = encodeURIComponent(permalink);
  const encodedText = encodeURIComponent(text ? `${text}\n${permalink}` : permalink);

  return [
    { channel: "copy", label: "Copy link", href: null },
    { channel: "native", label: "System share", href: null },
    {
      channel: "whatsapp",
      label: "WhatsApp",
      href: `https://wa.me/?text=${encodedText}`,
    },
    {
      channel: "linkedin",
      label: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    },
    {
      channel: "twitter",
      label: "X",
      href: `https://twitter.com/intent/tweet?url=${encodedUrl}${
        text ? `&text=${encodeURIComponent(text)}` : ""
      }`,
    },
    {
      channel: "instagram_story",
      label: "Instagram Story",
      // Web cannot post Stories via official API without Meta app credentials.
      // Best-effort: copy link + open Instagram (mobile may hand off to app).
      href: "https://www.instagram.com/",
    },
  ];
}
