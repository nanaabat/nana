import type { Metadata, Viewport } from "next";
import "@/app/signup-chronicle.css";
import "@/app/ii1-feed.css";
import "@/app/workspace.css";
import { ExploreShellGate } from "@/components/explore/ExploreShellGate";
import { Ii1PwaRegister } from "@/components/explore/Ii1PwaRegister";

export const metadata: Metadata = {
  applicationName: "II.I",
  manifest: "/ii1.webmanifest",
  appleWebApp: {
    capable: true,
    title: "II.I",
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    apple: [{ url: "/icons/ii1-apple-180.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
};

/** Explore uses II.I icon chrome; brand tokens come from workspace-landing-theme via .ii1-app. */
export default function ExploreLayout({ children }: { children: React.ReactNode }) {
  return (
    <ExploreShellGate>
      <Ii1PwaRegister />
      {children}
    </ExploreShellGate>
  );
}
