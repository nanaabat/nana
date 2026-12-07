import path from "node:path";
import type { NextConfig } from "next";
import { isDoudVercelProject } from "./lib/config/doud-vercel-project";
import { ESI_II1_BRAND_PATHS } from "./lib/config/public-hosts";

const doudBuild =
  isDoudVercelProject() ||
  (process.env.NEXT_PUBLIC_SITE_MARK || "").trim().toLowerCase() === "doud" ||
  /wedoudin\.com/i.test(process.env.NEXT_PUBLIC_APP_URL || "");
// Doud auth is self-hosted GoTrue at auth.wedoudin.com, not supabase.co.
const authConnect = doudBuild
  ? "https://auth.wedoudin.com wss://auth.wedoudin.com"
  : "https://*.supabase.co wss://*.supabase.co https://auth.wedoudin.com https://*.tryesi.com";

const nextConfig: NextConfig = {
  productionBrowserSourceMaps: false,
  /** Keep Turbopack inside new/esi (parent nana/pnpm-lock.yaml otherwise becomes the watch root). */
  turbopack: {
    root: path.join(__dirname),
  },
  /** Bundle Echo plugin files for /api/rhino/download on Vercel serverless. */
  outputFileTracingIncludes: {
    "/api/rhino/download": ["./data/rhino-beta/**/*", "./data/rhino-beta-quiet/**/*"],
    "/api/rhino/download/route": ["./data/rhino-beta/**/*", "./data/rhino-beta-quiet/**/*"],
    "/api/rhino/setup": ["./data/rhino-beta/**/*"],
    "/api/rhino/setup/route": ["./data/rhino-beta/**/*"],
    "/api/revit/download": ["./data/revit-beta/**/*"],
    "/api/revit/download/route": ["./data/revit-beta/**/*"],
    "/api/revit/setup": ["./data/revit-beta/**/*"],
    "/api/revit/setup/route": ["./data/revit-beta/**/*"],
    "/api/illustrator/download": ["./data/illustrator-beta/**/*"],
    "/api/illustrator/download/route": ["./data/illustrator-beta/**/*"],
    "/api/illustrator/setup": ["./data/illustrator-beta/**/*"],
    "/api/illustrator/setup/route": ["./data/illustrator-beta/**/*"],
    "/api/yc/doud/download": ["./data/rhino-beta/**/*", "./data/illustrator-beta/**/*"],
    "/api/yc/doud/download/route": ["./data/rhino-beta/**/*", "./data/illustrator-beta/**/*"],
    "/api/echo/setup": ["./data/**/*"],
    "/api/echo/setup/route": ["./data/**/*"],
    "/api/gos/cli/download": ["./packages/gos-cli/**/*"],
    "/api/gos/cli/download/route": ["./packages/gos-cli/**/*"],
    "/api/gos/cli/setup": ["./data/gos-cli/**/*", "./packages/gos-cli/**/*"],
    "/api/gos/cli/setup/route": ["./data/gos-cli/**/*", "./packages/gos-cli/**/*"],
  },
  async headers() {
    const stripeCsp = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self' https://checkout.stripe.com https://hooks.stripe.com",
      "img-src 'self' data: blob: https://*.stripe.com https://*.stripe.network",
      "font-src 'self' data: https://js.stripe.com https://*.stripe.com",
      "style-src 'self' 'unsafe-inline' https://js.stripe.com https://*.stripe.com",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://*.stripe.com",
      `connect-src 'self' https://api.stripe.com https://*.stripe.com https://*.stripe.network ${authConnect}`,
      "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://*.stripe.com https://*.stripe.network",
      "worker-src 'self' blob:",
    ].join("; ");

    const stripeCheckoutHeaders = [
      { key: "Content-Security-Policy", value: stripeCsp },
    ];

    return [
      {
        source: "/:path*",
        headers: [
          { key: "Accept-CH", value: "Sec-CH-Prefers-Color-Scheme" },
          { key: "Critical-CH", value: "Sec-CH-Prefers-Color-Scheme" },
          { key: "Vary", value: "Sec-CH-Prefers-Color-Scheme" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value:
              'camera=(self), microphone=(self), geolocation=(), payment=(self "https://js.stripe.com")',
          },
        ],
      },
      {
        source: "/api/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet, noai, noimageai" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
      {
        source: "/_next/static/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet, noai, noimageai" },
        ],
      },
      {
        source: "/product/chapters/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noai, noimageai" },
        ],
      },
      {
        source: "/llms.txt",
        headers: [
          { key: "Cache-Control", value: "public, max-age=3600" },
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
        ],
      },
      {
        source: "/ii1-sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/ii1.webmanifest",
        headers: [
          { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
      {
        source: "/vault-sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/vault.webmanifest",
        headers: [
          { key: "Content-Type", value: "application/manifest+json; charset=utf-8" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
      { source: "/checkout", headers: stripeCheckoutHeaders },
      { source: "/checkout/:path*", headers: stripeCheckoutHeaders },
      { source: "/billing", headers: stripeCheckoutHeaders },
      { source: "/billing/:path*", headers: stripeCheckoutHeaders },
      { source: "/account/plan", headers: stripeCheckoutHeaders },
    ];
  },
  async redirects() {
    const to = (sources: string[], destination: string) =>
      sources.flatMap((source) => [
        { source, destination, permanent: false },
        { source: `${source}/:path*`, destination, permanent: false },
      ]);
    return [
      ...to(
        [
          "/signup",
          "/begin",
          "/choose-plan",
          "/beta-lounge",
          "/welcome",
          "/beta",
          "/join-beta",
          "/beta-leads",
          "/become-a-doud",
          "/take-back-your-time",
          "/pricing",
          "/join",
        ],
        "/waitlist",
      ),
      ...to(["/enterprise", "/contact-sales", "/demo"], "/meet-doud"),
      { source: "/time-travel", destination: "/", permanent: false },
      ...to(
        [
          "/explore",
          "/download",
          "/docs",
          "/changelog",
          "/product",
          "/echo",
          "/get-ooo",
          "/vault",
          "/desk",
        ],
        "/",
      ),
      ...ESI_II1_BRAND_PATHS.map((source) => ({
        source,
        destination: "/",
        permanent: false,
      })),
    ];
  },
  async rewrites() {
    return [
      { source: "/@nana-studio", destination: "/u/nana" },
      { source: "/@:handle", destination: "/u/:handle" },
    ];
  },
  env: {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    /** test | main set by `scripts/build-web.mjs` or Vercel for esi-test vs esi-main */
    NEXT_PUBLIC_ESI_SITE_TIER: process.env.NEXT_PUBLIC_ESI_SITE_TIER || "",
  },
};

export default nextConfig;
