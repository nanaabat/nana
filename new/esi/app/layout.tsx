import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import "./theme-light.css";
import "./theme-light-surfaces.css";
import "./theme-light-marketing.css";
import "./theme-forced.css";
import "./workspace-landing-theme.css";
import "./landing-aba.css";
import "./landing-aba-dark.css";
import "./landing-anime-stories.css";
import "./landing-chapters.css";
import "./landing-chronicle-demo.css";
import "./landing-fashion-collab.css";
import "./landing-verse-film.css";
import "./landing-doud-strip.css";
import "./landing-neo-feature.css";
import "./landing-desktop-showcase.css";
import "./landing-desktop-bento.css";
import "./landing-time-travel-news.css";
import "./landing-time-travel-invite.css";
import "./landing-join-team.css";
import "./careers.css";
import "./enterprise.css";
import "./contact-sales.css";
import "./landing-mobile.css";
import "./landing-site-bar.css";
import "./time-machine-game.css";
import "./landing-closer-apple.css";
import "./landing-scroll-note.css";
import "./landing-ooo.css";
import "./landing-compare-ways.css";
import "./product-pages.css";
import "./theme-light-still.css";
import { ThemeOverride } from "@/components/ThemeOverride";
import { SitePageAnalytics } from "@/components/analytics/SitePageAnalytics";
import { ProductionPreviewBanner } from "@/components/site/ProductionPreviewBanner";
import {
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
  buildPageMetadata,
  getSiteMetadataBase,
} from "@/lib/seo/site-metadata";
import { OS_FOLLOW_HOSTS } from "@/lib/theme/resolve-esi-theme";

export const metadata: Metadata = {
  metadataBase: getSiteMetadataBase(),
  ...buildPageMetadata({
    title: DEFAULT_SITE_TITLE,
    description: DEFAULT_SITE_DESCRIPTION,
    path: "/",
  }),
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/brand/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1a1c" },
  ],
};

const themeBootstrap = `(function(){try{var FOLLOW=${JSON.stringify(OS_FOLLOW_HOSTS)};var p=new URLSearchParams(location.search),t=p.get("esi-theme"),path=location.pathname||"/",host=location.hostname,followOs=FOLLOW.indexOf(host)!==-1||host.indexOf("esi-test-git-")===0||host.indexOf("esi-main-git-")===0;if(t!=="light"&&t!=="dark"){var marketingLight=path==="/"||/^\\/(join|join-beta|careers|changelog|time-travel|legal|beta|beta-leads|lead|contact-sales|enterprise|docs|product)(\\/|$)/.test(path);t=(marketingLight&&!followOs)?"light":(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark")}document.documentElement.dataset.esiTheme=t;document.documentElement.style.colorScheme=t;document.cookie="esi-theme="+t+"; path=/; max-age=31536000; SameSite=Lax";if(p.get("embed")==="1")document.documentElement.classList.add("esi-embed-root")}catch(e){}})();`;

/** Before paint: refresh on / always opens at the hero dial, not a chapter hash. */
const landingHomeBootstrap = `(function(){try{var path=location.pathname||"/";if(path!=="/")return;function pinHero(){history.scrollRestoration="manual";sessionStorage.setItem("esi-landing-fresh","1");if(location.hash){history.replaceState(null,"",path+location.search)}window.scrollTo(0,0)}pinHero();window.addEventListener("pageshow",function(e){if(e.persisted)pinHero()})}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { headers } = await import("next/headers");
  const h = await headers();
  const theme =
    h.get("x-esi-theme") === "dark" || h.get("x-esi-theme") === "light"
      ? h.get("x-esi-theme")!
      : "light";

  return (
    <html lang="en" data-esi-theme={theme} style={{ colorScheme: theme }} suppressHydrationWarning>
      <body
        className="antialiased"
        style={{ fontFamily: "system-ui, sans-serif" }}
        suppressHydrationWarning
      >
        <Script id="esi-theme-bootstrap" strategy="beforeInteractive">
          {themeBootstrap}
        </Script>
        <Script id="esi-landing-home-bootstrap" strategy="beforeInteractive">
          {landingHomeBootstrap}
        </Script>
        <ThemeOverride />
        <ProductionPreviewBanner />
        <SitePageAnalytics />
        {children}
      </body>
    </html>
  );
}
