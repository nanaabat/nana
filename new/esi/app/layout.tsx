import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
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
import "./doud-public.css";
import { cookies, headers } from "next/headers";
import { ThemeOverride } from "@/components/ThemeOverride";
import { SitePageAnalytics } from "@/components/analytics/SitePageAnalytics";
import { CookieNotice } from "@/components/site/CookieNotice";
import { ProductionPreviewBanner } from "@/components/site/ProductionPreviewBanner";
import {
  SITE_DATA_COOKIE,
  isCookieNoticeHost,
  normalizeSiteDataChoice,
} from "@/lib/cookies/site-data-choice";
import {
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
  buildPageMetadata,
  getSiteMetadataBase,
} from "@/lib/seo/site-metadata";
import { tabIconsForHost } from "@/lib/seo/host-tab-icons";
import { OS_FOLLOW_HOSTS } from "@/lib/theme/resolve-esi-theme";
import { isNanaAbaTurksonHost } from "@/lib/config/public-hosts";
import { isEsixvvHost, PHYSICAL_OS } from "@/lib/copy/physical-os";
import { NANA_PAGE_DESCRIPTION, NANA_PAGE_TITLE } from "@/content/nana-aba-turkson";
import "@/components/nana-aba-turkson/archive.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--esi-font-inter",
});

export async function generateMetadata(): Promise<Metadata> {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  if (isEsixvvHost(host)) {
    const image = {
      url: "/opengraph-image",
      width: 1200,
      height: 630,
      alt: PHYSICAL_OS.ogAlt,
    };
    return {
      metadataBase: new URL(`${PHYSICAL_OS.origin}/`),
      title: { absolute: PHYSICAL_OS.name },
      description: PHYSICAL_OS.description,
      icons: tabIconsForHost(host),
      openGraph: {
        type: "website",
        siteName: PHYSICAL_OS.name,
        title: PHYSICAL_OS.name,
        description: PHYSICAL_OS.description,
        url: `${PHYSICAL_OS.origin}/`,
        images: [image],
      },
      twitter: {
        card: "summary_large_image",
        site: PHYSICAL_OS.twitter,
        title: PHYSICAL_OS.name,
        description: PHYSICAL_OS.description,
        images: [image],
      },
    };
  }
  if (isNanaAbaTurksonHost(host)) {
    return {
      metadataBase: new URL("https://nanaabaturkson.com"),
      title: { default: NANA_PAGE_TITLE, template: "%s" },
      description: NANA_PAGE_DESCRIPTION,
      icons: tabIconsForHost(host),
      openGraph: {
        type: "website",
        siteName: NANA_PAGE_TITLE,
        images: [],
      },
      twitter: { card: "summary" },
    };
  }
  return {
    metadataBase: getSiteMetadataBase(),
    ...buildPageMetadata({
      title: DEFAULT_SITE_TITLE,
      description: DEFAULT_SITE_DESCRIPTION,
      path: "/",
    }),
    icons: tabIconsForHost(host),
    manifest: "/doud.webmanifest",
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0c" },
  ],
};

const themeBootstrap = `(function(){try{var host0=location.hostname;if(host0==="nanaabaturkson.com"||host0==="www.nanaabaturkson.com"){document.documentElement.dataset.esiTheme="light";document.documentElement.style.colorScheme="light";document.documentElement.classList.add("nat-host");return;}var FOLLOW=${JSON.stringify(OS_FOLLOW_HOSTS)};var p=new URLSearchParams(location.search),t=p.get("esi-theme"),path=location.pathname||"/",host=location.hostname,followOs=FOLLOW.indexOf(host)!==-1||host.indexOf("esi-test-git-")===0||host.indexOf("esi-main-git-")===0;if(t!=="light"&&t!=="dark"){var marketingLight=path==="/"||/^\\/(meet-doud|waitlist|about|ooo|login|legal|joindoudcampus|careers|sneak-peek|becoming-doud|doudt-click)(\\/|$)/.test(path);t=marketingLight?"light":(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark")}document.documentElement.dataset.esiTheme=t;document.documentElement.style.colorScheme=t;document.cookie="esi-theme="+t+"; path=/; max-age=31536000; SameSite=Lax";if(p.get("embed")==="1")document.documentElement.classList.add("esi-embed-root")}catch(e){}})();`;

/** Before paint: refresh on / always opens at the hero dial, not a chapter hash. */
const landingHomeBootstrap = `(function(){try{if(location.hostname==="nanaabaturkson.com"||location.hostname==="www.nanaabaturkson.com")return;var path=location.pathname||"/";if(path!=="/")return;function pinHero(){history.scrollRestoration="manual";sessionStorage.setItem("esi-landing-fresh","1");if(location.hash){history.replaceState(null,"",path+location.search)}window.scrollTo(0,0)}pinHero();window.addEventListener("pageshow",function(e){if(e.persisted)pinHero()})}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const h = await headers();
  const theme =
    h.get("x-esi-theme") === "dark" || h.get("x-esi-theme") === "light"
      ? h.get("x-esi-theme")!
      : "light";
  const host = (h.get("host") ?? "").split(":")[0];
  const personalHost = isNanaAbaTurksonHost(host);
  const siteMark = personalHost ? null : isEsixvvHost(host) ? "esi" : "doud";
  const siteDataChoice = (await cookies()).get(SITE_DATA_COOKIE)?.value;
  const showCookieNotice = isCookieNoticeHost(host) && !normalizeSiteDataChoice(siteDataChoice);

  return (
    <html
      lang="en"
      className={[personalHost ? "nat-host" : "", inter.variable].filter(Boolean).join(" ") || undefined}
      data-esi-theme={personalHost ? "light" : theme}
      data-site-mark={siteMark ?? undefined}
      style={{ colorScheme: personalHost ? "light" : theme }}
      suppressHydrationWarning
    >
      <body
        className="antialiased"
        style={{ fontFamily: personalHost ? "Arial, system-ui, sans-serif" : "system-ui, sans-serif" }}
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
        {showCookieNotice ? <CookieNotice variant={personalHost ? "line" : "card"} /> : null}
      </body>
    </html>
  );
}
