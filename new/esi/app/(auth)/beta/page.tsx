import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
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
    <div className="esi-auth-page esi-beta-program-page">
      <header className="esi-pricing-page__header">
        <EsiHomeLink className="esi-pricing-page__logo">
          <EsiLogo />
        </EsiHomeLink>
        <nav className="esi-pricing-page__nav" aria-label="Account">
          <Link href="/pricing">Pricing</Link>
          <Link href="/login">Sign in</Link>
          {user ? <Link href="/dashboard">Dashboard</Link> : null}
        </nav>
      </header>

      <main className="esi-beta-program-page__main">
        <BetaProgramJoin
          userEmail={user?.email}
          schedulerConfigured={schedulerConfigured}
          skipHref={skipHref}
        />
      </main>
    </div>
  );
}
