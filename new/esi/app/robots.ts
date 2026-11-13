import type { MetadataRoute } from "next";
import { ESI_MAIN_WEB_URL } from "@/lib/config/public-hosts";
import { AI_TRAINING_BOT_UA_PATTERNS, CRAWLER_DISALLOW_PATHS } from "@/lib/security/ai-crawlers";

const SITE = ESI_MAIN_WEB_URL;

/**
 * Crawler policy: marketing may be indexed by search engines;
 * AI training bots and private app/API paths are disallowed.
 */
export default function robots(): MetadataRoute.Robots {
  const disallow = [...CRAWLER_DISALLOW_PATHS];

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/m/",
          "/explore/line/l/",
          "/careers",
          "/changelog",
          "/product/",
          "/docs/",
          "/enterprise",
          "/contact-sales",
          "/beta-leads",
          "/legal/terms",
          "/legal/privacy",
          "/join-beta",
          "/beta",
          "/pricing",
        ],
        disallow,
      },
      ...AI_TRAINING_BOT_UA_PATTERNS.map((userAgent) => ({
        userAgent,
        disallow: ["/"] as string[],
      })),
    ],
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
