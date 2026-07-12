import type { MetadataRoute } from "next";

const SITE = "https://tryesi.com";

/** Marketing-only sitemap — omit app, API, and private surfaces. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    "/careers",
    "/changelog",
    "/enterprise",
    "/contact-sales",
    "/beta-leads",
    "/join-beta",
    "/beta",
    "/pricing",
    "/docs",
    "/product/echo",
    "/product/chronicle",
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
