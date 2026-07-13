import type { Metadata } from "next";
import { CareersShell } from "@/components/careers/CareersShell";
import { JoinBetaClient } from "@/components/beta/JoinBetaClient";
import { joinBetaProgram } from "@/lib/beta/join-beta-program";
import { getCurrentUser } from "@/lib/auth/session";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Join Esi · Personal invite",
  description: joinBetaProgram.lede,
  path: "/join-beta",
});

export default async function JoinBetaPage() {
  const user = await getCurrentUser();
  const schedulerConfigured = isBetaIntroSchedulerConfigured();

  return (
    <CareersShell>
      <JoinBetaClient
        userEmail={user?.email}
        schedulerConfigured={schedulerConfigured}
      />
    </CareersShell>
  );
}
