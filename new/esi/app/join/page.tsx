import type { Metadata } from "next";
import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { landing } from "@/components/landing/landing-content";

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
          <Link href="/" className="esi-join-page__logo" aria-label="Esi home">
            <EsiLogo />
          </Link>
          <nav className="esi-join-page__nav" aria-label="Join">
            <Link href="/">Home</Link>
            <Link href="/changelog">Changelog</Link>
            <Link href="/time-travel">Team notes</Link>
            <Link href="/beta">Begin</Link>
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
