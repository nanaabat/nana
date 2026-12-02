import type { Metadata } from "next";
import { headers } from "next/headers";
import { permanentRedirect } from "next/navigation";
import { FounderStoryPage } from "@/components/careers/FounderStoryPage";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { careersFounderStory, FOUNDER_STORY_HREF } from "@/lib/careers/careers-content";
import { isNanaAbaTurksonHost } from "@/lib/config/public-hosts";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "becoming doud",
  description: careersFounderStory.teaser.body,
  path: FOUNDER_STORY_HREF,
});

export default async function BecomingDoudPage() {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  if (isNanaAbaTurksonHost(host)) permanentRedirect("https://nanaabaturkson.com/");

  return (
    <div className="esi-landing esi-landing--aba esi-founder-story-shell">
      <LandingMeProvider>
        <LandingSiteHeader />
      </LandingMeProvider>
      <main className="esi-founder-story-shell__main">
        <FounderStoryPage variant="marketing" />
      </main>
      <EsiSiteFooter className="esi-founder-story-shell__footer" variant="landing" />
    </div>
  );
}
