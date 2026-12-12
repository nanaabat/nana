import type { MetadataRoute } from "next";
import { DOUD_PUBLIC_ORIGIN } from "@/lib/doud/public-site";

const SITE = DOUD_PUBLIC_ORIGIN;

/** Public Doud pages. Retired product paths are redirects, not sitemap entries. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/meet-doud",
    "/sneak-peek",
    "/becoming-doud",
    "/joindoudcampus",
    "/waitlist",
    "/doudt-click",
    "/ooo",
    "/careers",
    "/login",
    "/legal/terms",
    "/legal/privacy",
  ];

  const now = new Date();
  return paths.map((path) => ({
    url: `${SITE}${path === "/" ? "" : path}`,
    lastModified: now,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : 0.6,
  }));
}
