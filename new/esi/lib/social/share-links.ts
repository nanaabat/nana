/** Build share destinations for an II.I post permalink. */

export type ShareChannel =
  | "copy"
  | "native"
  | "whatsapp"
  | "sms"
  | "facebook"
  | "linkedin"
  | "twitter"
  | "tiktok"
  | "instagram"
  | "instagram_story";

/** How Story compose should be attempted on web (honest tiers). */
export type InstagramStoryStrategy = "web_share_file" | "clipboard_open" | "mobile_intent";

export type ShareTarget = {
  channel: ShareChannel;
  label: string;
  /** Absolute URL to open, or null when the client should copy / native-share. */
  href: string | null;
  /** Present for instagram_story: client picks the best available strategy. */
  strategies?: InstagramStoryStrategy[];
  hint?: string;
};

/**
 * Crawlable process URL. One post is the time machine: the face they share,
 * plus every moment behind it when they open II.I.
 */
export function buildPostPermalink(origin: string, _handle: string, postId: string): string {
  const base = origin.replace(/\/$/, "");
  return `${base}/m/${encodeURIComponent(postId)}`;
}

/** Mobile story-camera scheme (best-effort; not a Meta contract). */
export function instagramStoryCameraHref(): string {
  return "instagram://story-camera";
}

export function buildShareTargets(permalink: string, caption?: string): ShareTarget[] {
  const text = (caption ?? "").trim().slice(0, 180);
  const encodedUrl = encodeURIComponent(permalink);
  const encodedText = encodeURIComponent(text ? `${text}\n${permalink}` : permalink);

  return [
    { channel: "copy", label: "Copy link", href: null },
    { channel: "native", label: "Share sheet", href: null },
    {
      channel: "whatsapp",
      label: "WhatsApp",
      href: `https://wa.me/?text=${encodedText}`,
    },
    {
      channel: "sms",
      label: "Messages",
      href: `sms:?&body=${encodedText}`,
    },
    {
      channel: "facebook",
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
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
      channel: "tiktok",
      label: "TikTok",
      href: "https://www.tiktok.com/",
      hint: "Link copied. Paste it in TikTok so people open this process on II.I.",
    },
    {
      channel: "instagram",
      label: "Instagram",
      href: "https://www.instagram.com/",
      hint: "Link copied. Paste it on a post, Reel, or Story so people open this process on II.I.",
    },
    {
      channel: "instagram_story",
      label: "Stories",
      href: "https://www.instagram.com/",
      strategies: ["web_share_file", "clipboard_open", "mobile_intent"],
      hint: "Web cannot publish Stories directly. We copy your II.I link so you can paste it.",
    },
  ];
}

export function isMobileUserAgent(ua: string): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
}

/**
 * Resolve the best Story attempt for this environment.
 * Pure helper for UI + tests. Does not claim native Stories compose.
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
