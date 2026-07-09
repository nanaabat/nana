import { CareersShell } from "@/components/careers/CareersShell";
import { BetaProgramJoin } from "@/components/pricing/BetaProgramJoin";
import { sanitizeLoginNext } from "@/lib/auth/login-next-cookie";
import { getCurrentUser } from "@/lib/auth/session";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";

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
