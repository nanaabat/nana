import type { Metadata } from "next";
import { headers } from "next/headers";
import { AboutPage } from "@/components/nana-aba-turkson/AboutPage";
import { FounderStoryPage } from "@/components/careers/FounderStoryPage";
import { LandingMeProvider } from "@/components/landing-aba/LandingMeProvider";
import { LandingSiteHeader } from "@/components/landing-aba/LandingSiteHeader";
import { ProductThemeForce } from "@/components/product/ProductThemeForce";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";
import { careersFounderStory, FOUNDER_STORY_HREF } from "@/lib/careers/careers-content";
import { isNanaAbaTurksonHost } from "@/lib/config/public-hosts";
import { nanaArchiveMetadata } from "@/lib/nana-aba-turkson/guard";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  if (isNanaAbaTurksonHost(host)) {
    return nanaArchiveMetadata({
      title: "About · Nana Aba Aprewa Turkson",
      description: "I want to build things that haven't existed before.",
      path: "/about",
    });
  }
  return buildPageMetadata({
    title: `${careersFounderStory.title} · Esi`,
    description: careersFounderStory.teaser.body,
    path: FOUNDER_STORY_HREF,
  });
}

export default async function AboutFounderStoryPage() {
  const host = ((await headers()).get("host") ?? "").split(":")[0];
  if (isNanaAbaTurksonHost(host)) return <AboutPage />;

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
