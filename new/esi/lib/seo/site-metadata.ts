import type { Metadata } from "next";
import { ESI_MAIN_WEB_URL } from "@/lib/config/public-hosts";

export const SITE_NAME = "Esi";

export const DEFAULT_SITE_TITLE = "Doud: rewind your whole making process";

export const DEFAULT_SITE_DESCRIPTION =
  "Rewind and fast-forward every version of what you make, from sketch to CAD to fabrication. Join the Doud waitlist.";

/** Default link-preview image (relative to site root; Next resolves via metadataBase). */
export const DEFAULT_OG_IMAGE_PATH = "/brand/esi-time-machine-logo-3d.png";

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
      return new URL(fromEnv.endsWith("/") ? fromEnv : `${fromEnv}/`);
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
  const imagePath = input.imagePath ?? DEFAULT_OG_IMAGE_PATH;
  const description = input.description.trim();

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
      images: [{ url: imagePath }],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description,
      images: [imagePath],
    },
  };
}
