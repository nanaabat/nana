import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Inter } from "next/font/google";
import "./globals.css";
import "./theme-light.css";
import "./theme-light-surfaces.css";
import "./theme-forced.css";
import "./landing-aba.css";
import "./landing-aba-dark.css";
import "./landing-anime-stories.css";
import "./landing-chapters.css";
import "./landing-chronicle-demo.css";
import "./landing-fashion-collab.css";
import "./landing-neo-feature.css";
import "./landing-desktop-showcase.css";
import "./landing-desktop-bento.css";
import "./landing-time-travel-news.css";
import "./landing-time-travel-invite.css";
import "./landing-join-team.css";
import "./landing-mobile.css";
import "./landing-closer-apple.css";
import { ThemeOverride } from "@/components/ThemeOverride";
import { OS_FOLLOW_HOSTS } from "@/lib/theme/resolve-esi-theme";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--esi-font-inter",
});

export const metadata: Metadata = {
  title: "Esi — The design time machine",
  description:
    "Version memory for creative work: commits, lanes, and a timeline you can restore — web and Windows desktop.",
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

// Pre-paint theme: only the landing root ("/") may be dark. Everything else is
// light. On OS-follow hosts the landing follows the OS preference; elsewhere it
// stays light unless explicitly forced with ?esi-theme=.
const themeBootstrap = `(function(){try{var FOLLOW=${JSON.stringify(
  OS_FOLLOW_HOSTS,
)};var p=new URLSearchParams(location.search),t=p.get("esi-theme"),path=location.pathname||"/",host=location.hostname,followOs=FOLLOW.indexOf(host)!==-1||host.indexOf("esi-test-git-")===0,theme;if(path!=="/"){theme="light"}else if(t==="light"||t==="dark"){theme=t}else if(followOs){theme=window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}else{theme="light"}document.documentElement.dataset.esiTheme=theme;document.documentElement.style.colorScheme=theme;if(p.get("embed")==="1")document.documentElement.classList.add("esi-embed-root")}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className={`${inter.className} antialiased`} suppressHydrationWarning>
        <Script id="esi-theme-bootstrap" strategy="beforeInteractive">
          {themeBootstrap}
        </Script>
        <ThemeOverride />
        {children}
      </body>
    </html>
  );
}
