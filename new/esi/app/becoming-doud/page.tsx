import type { Metadata } from "next";
import { headers } from "next/headers";
import { permanentRedirect } from "next/navigation";
import { FounderStoryPage } from "@/components/careers/FounderStoryPage";
import { DoudSiteFooter } from "@/components/site/DoudSiteFooter";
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
    <div className="doud-story">
      <FounderStoryPage variant="marketing" />
      <DoudSiteFooter />
    </div>
  );
}
