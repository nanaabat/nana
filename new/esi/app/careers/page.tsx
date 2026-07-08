import type { Metadata } from "next";
import { CareersIndexClient } from "@/components/careers/CareersIndexClient";
import { CareersShell } from "@/components/careers/CareersShell";
import { careersHero } from "@/lib/careers/careers-content";

export const metadata: Metadata = {
  title: "Careers · Esi",
  description: careersHero.headline,
};

export default function CareersPage() {
  return (
    <CareersShell>
      <CareersIndexClient />
    </CareersShell>
  );
}
