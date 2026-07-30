/** Build share destinations for an II.I post permalink. */

export type ShareChannel =
  | "copy"
  | "messages"
  | "native"
  | "whatsapp"
  | "linkedin"
  | "twitter"
  | "instagram_story";

/** How Instagram Story should be attempted on web (honest tiers). */
export type InstagramStoryStrategy = "web_share_file" | "clipboard_open" | "mobile_intent";

export type ShareTarget = {
  channel: ShareChannel;
  label: string;
  /** Absolute URL to open, or null when the client should copy / native-share. */
  href: string | null;
  /** Present for instagram_story — client picks the best available strategy. */
  strategies?: InstagramStoryStrategy[];
  hint?: string;
};

export function buildPostPermalink(origin: string, handle: string, postId: string): string {
  const base = origin.replace(/\/$/, "");
  const h = handle.replace(/^@/, "").trim();
  return `${base}/u/${encodeURIComponent(h)}#ii1-post-${encodeURIComponent(postId)}`;
}

/** Mobile Instagram story-camera scheme (best-effort; not a Meta contract). */
export function instagramStoryCameraHref(): string {
  return "instagram://story-camera";
}

export function buildShareTargets(permalink: string, caption?: string): ShareTarget[] {
  const text = (caption ?? "").trim().slice(0, 180);
  const encodedUrl = encodeURIComponent(permalink);
  const encodedText = encodeURIComponent(text ? `${text}\n${permalink}` : permalink);

  return [
    { channel: "copy", label: "Copy link", href: null },
    { channel: "messages", label: "Messages", href: null },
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
      // Web cannot post Stories via official API without Meta native partnership.
      // Strategies (client picks): Web Share Level 2 with file → clipboard + open → mobile intent.
      href: "https://www.instagram.com/",
      strategies: ["web_share_file", "clipboard_open", "mobile_intent"],
      hint: "Web cannot publish Stories directly. We copy your link and open Instagram so you can paste it into a Story.",
    },
  ];
}

export function isMobileUserAgent(ua: string): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
}

/**
 * Resolve the best Instagram Story attempt for this environment.
 * Pure helper for UI + tests — does not claim native Stories compose.
 */
export function resolveInstagramStoryPlan(input: {
  userAgent: string;
  canShareFiles: boolean;
  hasMediaFile: boolean;
}): { strategy: InstagramStoryStrategy; openHref: string } {
  if (input.canShareFiles && input.hasMediaFile) {
    return { strategy: "web_share_file", openHref: "https://www.instagram.com/" };
  }
  if (isMobileUserAgent(input.userAgent)) {
    return { strategy: "mobile_intent", openHref: instagramStoryCameraHref() };
  }
  return { strategy: "clipboard_open", openHref: "https://www.instagram.com/" };
}
