import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ESI_LEGAL } from "@/lib/legal/esi-legal";

export const metadata: Metadata = {
  title: "Privacy | Esi",
  description: "Privacy for the Doud time machine, the waitlist, and sign-in.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** Shared with account onboarding. Public page copy only. */
export function EsiPrivacyArticle() {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">Privacy</h1>
        <p className="esi-careers-role__meta">
          Effective {ESI_LEGAL.lastUpdated}. {ESI_LEGAL.operator}.
        </p>
      </header>
      <div className="esi-careers-role__prose">
        <p>Doud keeps a place in time for the work you make.</p>
        <p>This page covers tryesi.com, the waitlist, and sign-in.</p>
        <Section title="What we keep">
          <p>If you join with email, we keep that email and your place in the line.</p>
          <p>If you sign in with Google, Google sends us the account you chose. We use it to open your time machine.</p>
          <p>A referral code remembers who invited you. After 3 people join from your link, your place can move.</p>
          <p>A note you send from Contact stays with that message.</p>
        </Section>
        <Section title="What we do not do">
          <p>We do not sell your personal information.</p>
          <p>We do not put your files into a public training set.</p>
        </Section>
        <Section title="Your choices">
          <p>Email us from the address on the account and we can show, correct, or delete what we have.</p>
          <p>
            Privacy questions: <a href={`mailto:${ESI_LEGAL.supportEmail}`}>{ESI_LEGAL.supportEmail}</a>.
          </p>
        </Section>
      </div>
    </article>
  );
}

export default function PrivacyPage() {
  return (
    <>
      <EsiPrivacyArticle />
      <footer className="esi-careers-role__footer">
        <Link href="/legal/terms" className="esi-changelog-index__link">
          Terms
        </Link>
      </footer>
    </>
  );
}
