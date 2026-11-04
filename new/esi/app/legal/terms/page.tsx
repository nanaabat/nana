import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ESI_LEGAL } from "@/lib/legal/esi-legal";

export const metadata: Metadata = {
  title: "Terms | Esi",
  description: "Terms for the Doud time machine on tryesi.com.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** Public terms for the time machine page. */
export function EsiTermsArticle() {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">Terms</h1>
        <p className="esi-careers-role__meta">
          Effective {ESI_LEGAL.lastUpdated}. {ESI_LEGAL.operator}.
        </p>
      </header>
      <div className="esi-careers-role__prose">
        <p>These terms cover the public time machine on tryesi.com.</p>
        <p>
          They sit with the <Link href="/legal/privacy">Privacy</Link> page.
        </p>
        <Section title="The page">
          <p>Rewind and fast forward are a way to see Doud move through a tape.</p>
          <p>A place in line is a waitlist number. It is not a purchase and not a promise of a date.</p>
          <p>A slot that is years away is the time the queue can offer. It is not a booked meeting.</p>
        </Section>
        <Section title="Your account">
          <p>Sign-in is for people who already have an account. Google and email both open that same account.</p>
          <p>You are responsible for the address you give us.</p>
          <p>You must be able to agree to these terms.</p>
        </Section>
        <Section title="The work">
          <p>You keep what you make. We keep the record needed to run Doud.</p>
          <p>Do not misuse the site, the line, or someone else&apos;s account.</p>
        </Section>
        <Section title="Contact">
          <p>
            Questions: <a href={`mailto:${ESI_LEGAL.supportEmail}`}>{ESI_LEGAL.supportEmail}</a>.
          </p>
        </Section>
      </div>
    </article>
  );
}

export default function TermsPage() {
  return (
    <>
      <EsiTermsArticle />
      <footer className="esi-careers-role__footer">
        <Link href="/legal/privacy" className="esi-changelog-index__link">
          Privacy
        </Link>
      </footer>
    </>
  );
}
