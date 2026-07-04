import Link from "next/link";
import { LandingPricing } from "@/components/landing/LandingPricing";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { getCurrentUser } from "@/lib/auth/session";

export default async function PricingPage() {
  const user = await getCurrentUser();

  return (
    <div className="esi-auth-page esi-pricing-page">
      <header className="esi-pricing-page__header">
        <EsiHomeLink className="esi-pricing-page__logo">
          <EsiLogo />
        </EsiHomeLink>
        <nav className="esi-pricing-page__nav" aria-label="Account">
          <Link href="/login">Sign in</Link>
          {!user ? <Link href="/begin">Get started free</Link> : null}
          {user ? <Link href="/dashboard">Dashboard</Link> : null}
        </nav>
      </header>

      <main className="esi-pricing-page__main">
        <LandingPricing isLoggedIn={Boolean(user)} variant="page" />
      </main>
    </div>
  );
}
