/** Build share destinations for an II.I post permalink. */

import { ESI_II1_HOST, ESI_II1_WEB_URL, ESI_MAIN_WEB_URL } from "@/lib/config/public-hosts";

/**
 * Origin Instagram / Facebook / X can fetch for OG.
 * Never hand preview hosts (m7k9n2, p4x2q8, *.vercel.app) to those crawlers.
 */
export function publicWebShareOrigin(preferred?: string | null): string {
  const raw = (preferred ?? "").trim().replace(/\/$/, "");
  if (/^https:\/\/(www\.)?(esixvv\.com|tryesi\.com)$/i.test(raw)) return ESI_MAIN_WEB_URL;
  if (/^https:\/\/ii\.tryesi\.com$/i.test(raw)) return ESI_II1_WEB_URL;
  if (/^https:\/\/line\.tryesi\.com$/i.test(raw)) return raw;
  if (typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    if (
      host === "esixvv.com" ||
      host === "www.esixvv.com" ||
      host === "tryesi.com" ||
      host === "www.tryesi.com"
    ) {
      return ESI_MAIN_WEB_URL;
    }
    if (host === ESI_II1_HOST) return ESI_II1_WEB_URL;
    if (host === "line.tryesi.com") return "https://line.tryesi.com";
  }
  return ESI_MAIN_WEB_URL;
}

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
  | "instagram_reels"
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
  /**
   * unfurl: the other app shows our photo card from the URL (X, Facebook, iMessage).
   * paste_media: they post the photo/video themselves; captions are not tappable (Instagram, TikTok).
   */
  surface?: "unfurl" | "paste_media" | "copy";
};

/**
 * Crawlable process URL. One post is the time machine: the face they share,
 * plus every moment behind it when they open II.I.
 */
export function buildPostPermalink(origin: string, _handle: string, postId: string): string {
  const base = publicWebShareOrigin(origin);
  return `${base}/m/${encodeURIComponent(postId)}`;
}

/** Caption people paste on Instagram / TikTok. Handle + II.I + link. */
export function buildOutgoingShareText(input: {
  permalink: string;
  handle?: string;
  caption?: string;
}): string {
  const caption = (input.caption ?? "").trim();
  const handle = (input.handle ?? "").replace(/^@+/g, "").trim();
  const by = handle ? `@${handle} on II.I` : "On II.I";
  return [caption, by, input.permalink].filter((part) => part.length > 0).join("\n\n");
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
    { channel: "copy", label: "Copy link", href: null, surface: "copy" },
    { channel: "native", label: "Share sheet", href: null, surface: "copy" },
    {
      channel: "twitter",
      label: "X",
      href: `https://twitter.com/intent/tweet?url=${encodedUrl}${
        text ? `&text=${encodeURIComponent(text)}` : ""
      }`,
      surface: "unfurl",
      hint: "X shows a large photo from this link. Tap opens the post on II.I.",
    },
    {
      channel: "whatsapp",
      label: "WhatsApp",
      href: `https://wa.me/?text=${encodedText}`,
      surface: "unfurl",
    },
    {
      channel: "sms",
      label: "Messages",
      href: `sms:?&body=${encodedText}`,
      surface: "unfurl",
    },
    {
      channel: "facebook",
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      surface: "unfurl",
    },
    {
      channel: "linkedin",
      label: "LinkedIn",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      surface: "unfurl",
    },
    {
      channel: "instagram",
      label: "Instagram",
      href: "https://www.instagram.com/",
      surface: "paste_media",
      hint: "Captions are not tappable. We copy the II.I link for your Story or bio.",
    },
    {
      channel: "instagram_reels",
      label: "Reels",
      href: "https://www.instagram.com/reels/create/",
      surface: "paste_media",
      hint: "Same as Instagram: we hand off the video or photo and copy the II.I link for your bio.",
    },
    {
      channel: "tiktok",
      label: "TikTok",
      href: "https://www.tiktok.com/",
      surface: "paste_media",
      hint: "Captions are not tappable. Paste the link in your bio, or share the video from your phone.",
    },
    {
      channel: "instagram_story",
      label: "Stories",
      href: "https://www.instagram.com/",
      surface: "paste_media",
      strategies: ["web_share_file", "clipboard_open", "mobile_intent"],
      hint: "Add a link sticker on a phone. We copy the II.I link and try to hand off the photo.",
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
