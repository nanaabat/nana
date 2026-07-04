import type { Metadata } from "next";
import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { landing } from "@/components/landing-aba/landing-content";

export const metadata: Metadata = {
  title: "Join us · Esi",
  description: "Join the Esi team — building the future of the physical-digital world.",
};

export default function JoinPage() {
  const mailto = `mailto:${landing.joinTeam.email}?subject=${encodeURIComponent("Esi — team openings")}`;

  return (
    <div className="esi-join-page min-h-screen">
      <header className="esi-join-page__header">
        <div className="esi-join-page__header-inner">
          <EsiHomeLink className="esi-join-page__logo" aria-label="Esi home">
            <EsiLogo />
          </EsiHomeLink>
          <nav className="esi-join-page__nav" aria-label="Join">
            <Link href="/">Home</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/login">Sign in</Link>
          </nav>
        </div>
      </header>

      <main className="esi-join-page__main">
        <div className="esi-join-page__grid">
          <div className="esi-join-page__copy">
            <h1 className="esi-join-page__line">{landing.joinTeam.line}</h1>
            <a href={mailto} className="esi-join-page__cta">
              {landing.joinTeam.cta}
              <span aria-hidden> →</span>
            </a>
          </div>
          <div className="esi-join-page__visual" aria-hidden>
            <div className="esi-join-page__visual-frame">
              <p className="esi-join-page__visual-caption">Studio · timeline · disk + web</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
