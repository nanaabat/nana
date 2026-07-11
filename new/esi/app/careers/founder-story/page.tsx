import type { Metadata } from "next";
import { FounderStoryPage } from "@/components/careers/FounderStoryPage";
import { CareersShell } from "@/components/careers/CareersShell";
import { careersFounderStory } from "@/lib/careers/careers-content";

export const metadata: Metadata = {
  title: "Founder story · Careers · Esi",
  description: careersFounderStory.teaser.body,
};

export default function CareersFounderStoryRoute() {
  return (
    <CareersShell variant="detail">
      <FounderStoryPage />
    </CareersShell>
  );
}
