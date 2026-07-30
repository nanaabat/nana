import type { Metadata } from "next";
import { CareersShell } from "@/components/careers/CareersShell";
import { HeadLeadProgramView } from "@/components/beta/HeadLeadProgramView";
import { headLeadProgram } from "@/lib/beta/head-lead-program";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Head Beta Lead · Esi",
  description: headLeadProgram.tagline,
  path: "/beta-leads",
});

export default function HeadBetaLeadPage() {
  return (
    <CareersShell>
      <HeadLeadProgramView schedulerConfigured={isBetaIntroSchedulerConfigured()} />
    </CareersShell>
  );
}
