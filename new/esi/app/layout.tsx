import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import "./theme-light.css";
import "./theme-light-surfaces.css";
import "./theme-forced.css";
import "./workspace-landing-theme.css";
import "./landing-aba.css";
import "./landing-anime-stories.css";
import "./landing-chapters.css";
import "./landing-chronicle-demo.css";
import "./landing-fashion-collab.css";
import "./landing-neo-feature.css";
import "./landing-desktop-showcase.css";
import "./landing-time-travel-news.css";
import "./landing-time-travel-invite.css";
import "./landing-join-team.css";
import "./landing-closer-apple.css";
import { ThemeOverride } from "@/components/ThemeOverride";

export const metadata: Metadata = {
  title: "Esi · The design time machine",
  description:
    "Every world deserves memory. Track, manage, and restore every version of your creative work.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

const themeBootstrap = `(function(){try{var p=new URLSearchParams(location.search),t=p.get("esi-theme"),path=location.pathname||"/";if(t!=="light"&&t!=="dark"){var marketingLight=path==="/"||/^\\/(join|changelog|time-travel)(\\/|$)/.test(path);t=marketingLight?"light":(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark")}document.documentElement.dataset.esiTheme=t;document.documentElement.style.colorScheme=t;if(p.get("embed")==="1")document.documentElement.classList.add("esi-embed-root")}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className="antialiased"
        style={{ fontFamily: "system-ui, sans-serif" }}
        suppressHydrationWarning
      >
        <Script id="esi-theme-bootstrap" strategy="beforeInteractive">
          {themeBootstrap}
        </Script>
        <ThemeOverride />
        {children}
      </body>
    </html>
  );
}
