import type { Metadata } from "next";
import { DOUD_PUBLIC_ORIGIN } from "@/lib/doud/public-site";

export const SITE_NAME = "Doud";

export const DEFAULT_SITE_TITLE = "Doud";

export const DEFAULT_SITE_DESCRIPTION =
  "Talk, sketch, and build in the apps you already use. Rewind a mistake. Fast-forward an idea. Nothing is lost.";

/** Generated card. The older lamp file still says a retired host, so it is not used. */
export const DEFAULT_OG_IMAGE_PATH = "/opengraph-image";
export const DEFAULT_OG_IMAGE_URL = `${DOUD_PUBLIC_ORIGIN}/opengraph-image`;
export const DEFAULT_OG_IMAGE_WIDTH = 1200;
export const DEFAULT_OG_IMAGE_HEIGHT = 630;
export const DEFAULT_OG_IMAGE_ALT = "Doud is your making buddy.";

/** Twitter account for summary cards. */
export const TWITTER_SITE = "@wedoudin";

/** Public growth surfaces checked by smoke-growth-metadata.mjs */
export const GROWTH_OG_PATHS = [
  "/",
  "/meet-doud",
  "/waitlist",
  "/becoming-doud",
  "/sneak-peek",
  "/careers",
  "/ooo",
  "/legal/privacy",
  "/legal/terms",
] as const;

export function getSiteMetadataBase(): URL {
  return new URL(`${DOUD_PUBLIC_ORIGIN}/`);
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
