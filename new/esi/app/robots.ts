import type { MetadataRoute } from "next";
import { DOUD_PUBLIC_ORIGIN } from "@/lib/doud/public-site";
import { AI_TRAINING_BOT_UA_PATTERNS, CRAWLER_DISALLOW_PATHS } from "@/lib/security/ai-crawlers";

const SITE = DOUD_PUBLIC_ORIGIN;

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
          "/meet-doud",
          "/waitlist",
          "/becoming-doud",
          "/sneak-peek",
          "/doudt-click",
          "/ooo",
          "/careers",
          "/joindoudcampus",
          "/legal/terms",
          "/legal/privacy",
          "/login",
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
