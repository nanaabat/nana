import type { Metadata } from "next";
import { ESI_MAIN_WEB_URL, resolveMarketingAppOrigin } from "@/lib/config/public-hosts";

export const SITE_NAME = "Esi";

export const DEFAULT_SITE_TITLE = "doud. make it real, faster.";

export const DEFAULT_SITE_DESCRIPTION =
  "Rewind and fast forward for physical creation, from sketch to CAD to sim to fab. Join the waitlist.";

/** Default link-preview image. Absolute so crawlers always hit esixvv.com. */
export const DEFAULT_OG_IMAGE_PATH = "/brand/doud-og.png";
export const DEFAULT_OG_IMAGE_URL = `${ESI_MAIN_WEB_URL}/brand/doud-og.png`;
export const DEFAULT_OG_IMAGE_WIDTH = 1200;
export const DEFAULT_OG_IMAGE_HEIGHT = 630;
export const DEFAULT_OG_IMAGE_ALT = "make it real. faster. — doud";

/** Twitter account for summary cards. */
export const TWITTER_SITE = "@wedoudin";

/** Public growth surfaces checked by smoke-growth-metadata.mjs */
export const GROWTH_OG_PATHS = [
  "/",
  "/careers",
  "/join-beta",
  "/beta",
  "/beta-leads",
  "/contact-sales",
  "/enterprise",
  "/pricing",
] as const;

export function getSiteMetadataBase(): URL {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (fromEnv) {
    try {
      const origin = resolveMarketingAppOrigin(fromEnv);
      return new URL(origin.endsWith("/") ? origin : `${origin}/`);
    } catch {
      /* fall through */
    }
  }
  return new URL(`${ESI_MAIN_WEB_URL}/`);
}

export type PageMetadataInput = {
  title: string;
  description: string;
  /** Path starting with `/`, e.g. `/careers` */
  path: string;
  imagePath?: string;
  noIndex?: boolean;
};

function normalizePath(path: string): string {
  if (!path || path === "/") return "/";
  return path.startsWith("/") ? path : `/${path}`;
}

/**
 * Shared title/description + Open Graph + Twitter card metadata for marketing/growth pages.
 */
export function buildPageMetadata(input: PageMetadataInput): Metadata {
  const path = normalizePath(input.path);
  const description = input.description.trim();
  const image = input.imagePath
    ? { url: input.imagePath }
    : {
        url: DEFAULT_OG_IMAGE_URL,
        width: DEFAULT_OG_IMAGE_WIDTH,
        height: DEFAULT_OG_IMAGE_HEIGHT,
        alt: DEFAULT_OG_IMAGE_ALT,
      };

  return {
    title: input.title,
    description,
    ...(input.noIndex
      ? { robots: { index: false, follow: false } }
      : {}),
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: input.title,
      description,
      url: path,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      site: TWITTER_SITE,
      title: input.title,
      description,
      images: [image],
    },
  };
}
