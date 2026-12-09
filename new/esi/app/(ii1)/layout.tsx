import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "@/app/signup-chronicle.css";
import "@/app/ii1-feed.css";
import "@/app/workspace.css";
import { ExploreShellGate } from "@/components/explore/ExploreShellGate";
import { Ii1PwaRegister } from "@/components/explore/Ii1PwaRegister";
import { isDoudServing } from "@/lib/config/doud-domain-env";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  const doud = isDoudServing(host);
  const name = doud ? "Doud" : "II.I";
  return {
    applicationName: name,
    title: name,
    manifest: doud ? "/doud.webmanifest" : "/ii1.webmanifest",
    appleWebApp: {
      capable: true,
      title: name,
      // Always default. black-translucent expands iOS 26 into a tall milky
      // status toolbar. Opaque theme-color keeps a short solid strip.
      statusBarStyle: "default",
    },
    formatDetection: {
      telephone: false,
    },
    icons: {
      apple: [{ url: "/icons/ii1-apple-180.png", sizes: "180x180", type: "image/png" }],
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  /*
   * Match the page fill. Transparent / #00000000 makes iOS expand a frosted
   * status toolbar over the feed (taller than the old solid bar).
   */
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1a1c" },
  ],
};

/**
 * Shared II.I shell for Explore tabs and public `/u/[handle]` profiles.
 * Keeps phone chrome mounted across soft navigations (no full-viewport flash).
 */
export default function Ii1AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ExploreShellGate>
      <Ii1PwaRegister />
      {children}
    </ExploreShellGate>
  );
}
