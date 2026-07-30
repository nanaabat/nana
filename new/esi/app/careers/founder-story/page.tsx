import type { Metadata } from "next";
import { FounderStoryPage } from "@/components/careers/FounderStoryPage";
import { CareersShell } from "@/components/careers/CareersShell";
import { careersFounderStory } from "@/lib/careers/careers-content";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Founder story · Careers · Esi",
  description: careersFounderStory.teaser.body,
  path: "/careers/founder-story",
});

export default function CareersFounderStoryRoute() {
  return (
    <CareersShell variant="detail">
      <FounderStoryPage />
    </CareersShell>
  );
}
