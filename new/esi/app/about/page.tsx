import type { Metadata } from "next";
import { FounderStoryPage } from "@/components/careers/FounderStoryPage";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { ProductThemeForce } from "@/components/product/ProductThemeForce";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { careersFounderStory, FOUNDER_STORY_HREF } from "@/lib/careers/careers-content";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: `${careersFounderStory.title} · Esi`,
  description: careersFounderStory.teaser.body,
  path: FOUNDER_STORY_HREF,
});

export default function AboutFounderStoryPage() {
  return (
    <div className="esi-landing esi-landing--aba esi-founder-story-shell">
      <ProductThemeForce />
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
