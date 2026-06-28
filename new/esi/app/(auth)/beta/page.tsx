import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { BetaProgramJoin } from "@/components/pricing/BetaProgramJoin";
import { getCurrentUser } from "@/lib/auth/session";
import { isBetaIntroSchedulerConfigured } from "@/lib/scheduling/beta-intro-config";

export default async function BetaProgramPage() {
  const user = await getCurrentUser();
  const schedulerConfigured = isBetaIntroSchedulerConfigured();

  return (
    <div className="esi-auth-page esi-beta-program-page">
      <header className="esi-pricing-page__header">
        <Link href="/" className="esi-pricing-page__logo">
          <EsiLogo />
        </Link>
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
        />
      </main>
    </div>
  );
}
