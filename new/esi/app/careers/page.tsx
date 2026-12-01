import type { Metadata } from "next";
import { CareersIndexClient } from "@/components/careers/CareersIndexClient";
import { CareersShell } from "@/components/careers/CareersShell";
import { careersHero } from "@/lib/careers/careers-content";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Careers · Doud",
  description: careersHero.headline,
  path: "/careers",
});

export default function CareersPage() {
  return (
    <CareersShell>
      <CareersIndexClient />
    </CareersShell>
  );
}
