import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ESI_LEGAL } from "@/lib/legal/esi-legal";

export const metadata: Metadata = {
  title: "Terms of Service | Esi",
  description: "Terms of Service for Esi, including Doud and subscription.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function EsiTermsArticle() {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">Terms of Service</h1>
        <p className="esi-careers-role__meta">
          Effective {ESI_LEGAL.lastUpdated}. Operator: {ESI_LEGAL.operator} (&quot;Esi,&quot; &quot;we,&quot; &quot;us&quot;).
        </p>
      </header>
      <div className="esi-careers-role__prose">
        <p>
          These Terms cover Esi websites, APIs, Desk, and Doud. They sit with the{" "}
          <Link href="/legal/privacy">Privacy Policy</Link>.
        </p>
        <p>The words are short on purpose. The rules are still real.</p>
        <p>Scroll to the end before you tick a box that asks you to agree.</p>

        <Section title="1. You agree if you use Esi">
          <p>You agree if you create an account.</p>
          <p>You agree if you subscribe.</p>
          <p>You agree if you use the service.</p>
          <p>If you do not agree, do not use the service.</p>
          <p>You must be 18 or the age of majority where you live.</p>
          <p>You must be able to form a contract.</p>
          <p>If you use Esi for an organization, you say you can bind that organization.</p>
          <p>Some features also need an invite or a program acceptance.</p>
        </Section>

        <Section title="2. The service">
          <p>Esi is design portfolio, collaboration, and geometric memory.</p>
          <p>It is still pre-release.</p>
          <p>Features may change, be limited, or be withdrawn.</p>
          <p>We may suspend access for abuse, non-payment, security risk, or a break of these Terms.</p>
          <p>
            Plan capacity is in <Link href="/legal/usage-limits">Usage limits</Link>.
          </p>
        </Section>

        <Section title="3. Doud">
          <p>Doud (say dude) is the CAD adapter.</p>
          <p>It runs inside Rhino, Revit, and Illustrator.</p>
          <p>
            Rewind, Fast Forward, Collaborate, Preserve, and Trace are models inside Doud.
          </p>
          <p>They are not separate installs.</p>
          <p>Windows supports Rhino 7 and 8.</p>
          <p>macOS supports Rhino 8.</p>
          <p>Install Doud once on each computer you use.</p>
          <p>Doud depends on Esi web and OOO cloud.</p>
          <p>An outage may pause recording or sync.</p>
          <p>Keep your usual .3dm saves.</p>
          <p>Doud is not affiliated with McNeel &amp; Associates.</p>
          <p>Rhinoceros is a trademark of McNeel.</p>
          <p>You must follow your Rhino license.</p>
        </Section>

        <Section title="4. Billing">
          <p>Paid plans are billed through Stripe.</p>
          <p>The price is the one shown at checkout.</p>
          <p>Taxes may be added there.</p>
          <p>You can cancel in Billing, then Manage billing.</p>
          <p>Cancel stops future charges.</p>
          <p>Cancel does not by itself delete your account or your vaults.</p>
          <p>When a subscription ends, Doud in Rhino disconnects within about 15 minutes.</p>
          <p>It will not reconnect until you subscribe again.</p>
          <p>New plugin downloads and cloud sync stop.</p>
          <p>Timeline data already on Esi generally stays, under your plan and our retention.</p>
          <p>Live capture stops right away.</p>
          <p>Fees are not refunded after a billing period starts, unless the law or the checkout page says so.</p>
          <p>
            Billing questions: <a href={`mailto:${ESI_LEGAL.supportEmail}`}>{ESI_LEGAL.supportEmail}</a>.
          </p>
        </Section>

        <Section title="5. Your work">
          <p>You keep the rights to models and content you upload.</p>
          <p>You give us a worldwide, non-exclusive license to host, process, transmit, and display that content.</p>
          <p>That license is only to provide and secure the service.</p>
          <p>That includes team timelines and Doud sync.</p>
          <p>You say you have the rights to upload and share that content.</p>
          <p>Do not upload unlawful content.</p>
          <p>Do not upload someone else&apos;s work without permission.</p>
        </Section>

        <Section title="6. Your work and training">
          <p>We keep how you build.</p>
          <p>That means commands, whether a build is 2D or 3D, and counts.</p>
          <p>We use that record to run Doud and to improve it.</p>
          <p>We do not copy the shape for training until you say yes.</p>
          <p>If you sit on a team or a company seat, your company must say yes too.</p>
          <p>A company admin can say no for the whole company.</p>
          <p>Your company&apos;s shapes never train another company&apos;s results.</p>
          <p>If you say no later, we delete those shape copies.</p>
          <p>The same if you leave a seat or delete a vault.</p>
          <p>Encrypted Lines are never read for this.</p>
          <p>We do not sell this.</p>
          <p>We do not use your files to train public third-party foundation models.</p>
          <p>The Privacy Policy says the same rules in more detail.</p>
        </Section>

        <Section title="7. Acceptable use">
          <p>Do not break the law.</p>
          <p>Do not infringe other people&apos;s rights.</p>
          <p>Do not try to get in without permission.</p>
          <p>Do not scrape, overload, or disrupt the service.</p>
          <p>Do not resell access or share accounts.</p>
          <p>Do not misuse invite codes.</p>
          <p>Do not reverse engineer the service, except where the law forbids that limit.</p>
          <p>
            Follow <Link href="/legal/usage-limits">Usage limits</Link>.
          </p>
        </Section>

        <Section title="8. Beta">
          <p>tryesi.com may be visible on the public internet.</p>
          <p>That does not make Esi a generally available public service.</p>
          <p>Paid features, cloud sync, and vaults need an invite or an approval.</p>
          <p>Pre-release software can break, lose data, change, or stop.</p>
          <p>You use the beta at your own risk.</p>
          <p>Keep local backups of your design files.</p>
          <p>Browsing public pages does not give you a right to product access.</p>
        </Section>

        <Section title="9. Program agreements">
          <p>Some paid beta and Head Beta Lead programs use a separate agreement we send privately.</p>
          <p>Those papers are not on the public legal hub.</p>
          <p>If one of those papers conflicts with these Terms on confidentiality, feedback, or contractor pay, the more specific paper controls.</p>
          <p>We keep a record when you accept.</p>
        </Section>

        <Section title="10. No warranty">
          <p>The service and Doud are provided as is and as available.</p>
          <p>We give no warranties of any kind, where the law lets us say that.</p>
          <p>That includes merchantability, fitness for a particular purpose, and non-infringement.</p>
          <p>Some places do not allow this limit. There, it applies only as far as the law allows.</p>
        </Section>

        <Section title="11. How much we can owe">
          <p>To the maximum extent the law allows, we are not liable for indirect, incidental, special, consequential, or punitive damages.</p>
          <p>The same for lost profits, data, or goodwill.</p>
          <p>Our total liability for a claim is what you paid us in the twelve months before the claim.</p>
          <p>If you paid nothing, that cap is 100 US dollars, where the law allows a cap.</p>
          <p>Some places do not allow these limits. There, our liability is limited to the fullest extent the law permits.</p>
        </Section>

        <Section title="12. If a claim comes from you">
          <p>You will defend and indemnify Aba, Inc and its affiliates against claims from your content, where the law allows.</p>
          <p>The same if the claim comes from your misuse.</p>
          <p>The same if the claim comes from your break of these Terms or the law.</p>
          <p>That includes reasonable attorneys&apos; fees.</p>
        </Section>

        <Section title="13. Changes">
          <p>We may update these Terms.</p>
          <p>We will post the new version here and change the effective date.</p>
          <p>For a material change we may also email you or show a notice in the product.</p>
          <p>If you keep using the service after that date, you accept the update, except where the law requires a different yes.</p>
          <p>If you disagree, cancel and stop using the service.</p>
        </Section>

        <Section title="14. Which law">
          <p>These Terms are governed by the laws of the State of Delaware, USA.</p>
          <p>Conflict-of-law rules are excluded.</p>
          <p>That does not override a mandatory consumer protection law where you live.</p>
          <p>Venue is the state or federal courts in Delaware, except where that is prohibited.</p>
          <p>You consent to personal jurisdiction there, subject to those mandatory protections.</p>
        </Section>

        <Section title="15. General">
          <p>If one line cannot be enforced, the rest still stands.</p>
          <p>If we do not enforce a line, that is not a waiver.</p>
          <p>You may not assign these Terms without our consent.</p>
          <p>We may assign them in a corporate transaction.</p>
          <p>These Terms, the Privacy Policy, Usage limits, and any program agreement you accepted are the whole agreement.</p>
        </Section>

        <Section title="16. Contact">
          <p>
            Questions: <a href={`mailto:${ESI_LEGAL.supportEmail}`}>{ESI_LEGAL.supportEmail}</a>.
          </p>
          <p>
            Billing: <Link href="/billing">/billing</Link>. Legal hub: <Link href="/legal">/legal</Link>.
          </p>
        </Section>
      </div>
    </article>
  );
}

export default function TermsPage() {
  return (
    <>
      <DoudTermsArticle />
      <footer className="esi-careers-role__footer">
        <Link href="/legal/privacy" className="esi-changelog-index__link">
          Privacy
        </Link>
      </footer>
    </>
  );
}

function DoudTermsArticle() {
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
