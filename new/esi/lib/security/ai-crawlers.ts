/**
 * AI training / scraping crawler policy for esixvv.com.
 * robots.txt is advisory; proxy enforces User-Agent blocks.
 */

import { ESI_II1_BRAND_PATHS, ESI_II1_HOST } from "@/lib/config/public-hosts";

/**
 * Link-preview fetchers for X, Instagram DMs, iMessage, Slack, LinkedIn, WhatsApp.
 * Never treat these as training bots (FacebookBot / Bytespider stay blocked).
 * Facebot is a separate token from FacebookBot; do not substring-match "Facebot".
 */
export const SHARE_PREVIEW_BOT_UA_PATTERNS = [
  "facebookexternalhit",
  "instagram",
  "twitterbot",
  "slackbot",
  "linkedinbot",
  "whatsapp",
  "telegrambot",
  "discordbot",
] as const;

/** Public permalinks Instagram / Facebook must be able to fetch for OG. */
export function isPublicSharePermalink(pathname: string): boolean {
  if (pathname === "/m" || pathname.startsWith("/m/")) return true;
  if (/^\/explore\/line\/l\/[^/]+\/?$/.test(pathname)) return true;
  if (/^\/explore\/line\/l\/[^/]+\/(opengraph-image|twitter-image)/.test(pathname)) {
    return true;
  }
  return false;
}

const SHARE_PREVIEW_FACEBOT = /\bfacebot\b/i;

/** Known AI training / data-collection bots (case-insensitive substring match). */
export const AI_TRAINING_BOT_UA_PATTERNS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "anthropic-ai",
  "Claude-Web",
  "Google-Extended",
  "Google-CloudVertexBot",
  "CCBot",
  "Bytespider",
  "Amazonbot",
  "Applebot-Extended",
  "FacebookBot",
  "meta-externalagent",
  "cohere-ai",
  "Cohere-Bot",
  "Diffbot",
  "Omgilibot",
  "Omgili",
  "YouBot",
  "PerplexityBot",
  "Perplexity-User",
  "ImagesiftBot",
  "Timpibot",
  "Webzio-Extended",
  "AI2Bot",
  "Ai2Bot",
  "FriendlyCrawler",
  "icc-crawler",
  "Kangaroo Bot",
  "PetalBot",
  "Scrapy",
  "DataForSeoBot",
  "SemrushBot",
  "AhrefsBot",
  "DotBot",
  "MJ12bot",
  "MauiBot",
  "Claude-SearchBot",
  "Claude-User",
  "GoogleOther",
  "PanguBot",
  "img2dataset",
  "VelenPublicWebCrawler",
  "DuckAssistBot",
] as const;

/** Paths agents / crawlers should never index or harvest as training corpus. */
export const CRAWLER_DISALLOW_PATHS = [
  "/api/",
  "/admin",
  "/workspace",
  "/dashboard",
  "/studio",
  "/projects",
  "/activity",
  "/account",
  "/billing",
  "/settings",
  "/finance",
  "/q8n4x2",
  "/beta-lounge",
  "/team-chat",
  "/connect",
  "/get-ooo",
  "/get-doud",
  "/echo",
  "/explore",
  ...ESI_II1_BRAND_PATHS,
  "/login",
  "/signup",
  "/begin",
  "/welcome",
  "/choose-plan",
  "/report",
  "/download/desktop",
  "/product/chapters/",
  "/product/game-world/",
  "/auth/",
  "/u/",
  "/_next/",
] as const;

/** Source maps and raw source URLs are not pages. */
export function isHarvestableClientSourcePath(pathname: string): boolean {
  const path = pathname.split("?")[0] ?? pathname;
  if (/\.map$/i.test(path)) return true;
  if (/\.(?:tsx?|jsx|mjs|cjs|glsl|cs)$/i.test(path)) return true;
  return false;
}

/**
 * Search queries that ask ESI for implementation files.
 * They get an empty result. Vault names and handles still search normally.
 */
export function isImplementationProbeQuery(query: string): boolean {
  const q = query.trim();
  if (!q) return false;
  if (q.includes("..") || q.includes("\\")) return true;
  if (/\.(?:tsx?|jsx|mjs|cjs|map|cs|glsl)(?:$|[\s?#])/i.test(q)) return true;
  if (/sourceMappingURL|sourcemap/i.test(q)) return true;
  if (/chronicle-orbit|ooo-display-mesh|display-mesh-cas|EdgesGeometry/i.test(q)) return true;
  if (/\/_next\/|\/api\/projects\/[^/\s]+\/ooo\/mesh/i.test(q)) return true;
  return false;
}

export function isSharePreviewCrawler(userAgent: string | null | undefined): boolean {
  const ua = userAgent?.trim() ?? "";
  if (!ua) return false;
  if (SHARE_PREVIEW_FACEBOT.test(ua)) return true;
  const lower = ua.toLowerCase();
  return SHARE_PREVIEW_BOT_UA_PATTERNS.some((p) => lower.includes(p));
}

export function isAiTrainingCrawler(userAgent: string | null | undefined): boolean {
  const ua = userAgent?.trim() ?? "";
  if (!ua) return false;
  if (isSharePreviewCrawler(ua)) return false;
  const lower = ua.toLowerCase();
  return AI_TRAINING_BOT_UA_PATTERNS.some((p) => lower.includes(p.toLowerCase()));
}

/** Generative source files that must not be publicly fetchable. */
export function isBlockedProductSourcePath(pathname: string): boolean {
  if (!pathname.startsWith("/product/")) return false;
  return (
    /\.(txt|json|md)$/i.test(pathname) ||
    /\/_[^/]+$/i.test(pathname) ||
    /\/prompt[-_]/i.test(pathname)
  );
}

export function pathNeedsNoIndex(pathname: string): boolean {
  if (isPublicSharePermalink(pathname)) return false;
  for (const prefix of CRAWLER_DISALLOW_PATHS) {
    if (prefix.endsWith("/")) {
      if (pathname.startsWith(prefix) || pathname === prefix.slice(0, -1)) return true;
    } else if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return true;
    }
  }
  return false;
}

export function isNonProductionIndexHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === "esixvv.com" ||
    host === "www.esixvv.com" ||
    host === "wedoudin.com" ||
    host === "www.wedoudin.com" ||
    host === "tryesi.com" ||
    host === "www.tryesi.com" ||
    host === ESI_II1_HOST
  ) {
    return false;
  }
  if (host === "localhost" || host === "127.0.0.1") return true;
  if (host.endsWith(".vercel.app")) return true;
  if (host === "m7k9n2.tryesi.com" || host === "p4x2q8.tryesi.com") return true;
  const tier = (process.env.NEXT_PUBLIC_ESI_SITE_TIER || "").trim().toLowerCase();
  return tier === "test" || tier === "preview";
}
