import type { Metadata } from "next";
import { CareersShell } from "@/components/careers/CareersShell";
import { BetaProgramJoin } from "@/components/pricing/BetaProgramJoin";
import { sanitizeLoginNext } from "@/lib/auth/login-next-cookie";
import { getCurrentUser } from "@/lib/auth/session";
import { betaProgramCopy } from "@/lib/pricing/beta-program";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";
import { buildPageMetadata } from "@/lib/seo/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "Join the Esi beta",
  description: betaProgramCopy.lede,
  path: "/beta",
});

type BetaProgramPageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function BetaProgramPage({ searchParams }: BetaProgramPageProps) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const schedulerConfigured = isBetaIntroSchedulerConfigured();
  const skipHref = sanitizeLoginNext(params.next);

  return (
    <CareersShell>
      <BetaProgramJoin
        userEmail={user?.email}
        schedulerConfigured={schedulerConfigured}
        skipHref={skipHref}
      />
    </CareersShell>
  );
}
