import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { BetaProgramJoin } from "@/components/pricing/BetaProgramJoin";
import { getCurrentUser } from "@/lib/auth/session";
import {
  betaCalendarEmbedUrl,
  betaCalendarUrl,
} from "@/lib/pricing/beta-program";

export default async function BetaProgramPage() {
  const user = await getCurrentUser();
  const calendarUrl = betaCalendarUrl();
  const calendarEmbedUrl = betaCalendarEmbedUrl();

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
          calendarUrl={calendarUrl}
          calendarEmbedUrl={calendarEmbedUrl}
        />
      </main>
    </div>
  );
}
