import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ESI_LEGAL } from "@/lib/legal/esi-legal";

export const metadata: Metadata = {
  title: "Privacy Policy | Esi",
  description: "Privacy Policy for Esi websites, apps, Doud, and related services.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function EsiPrivacyArticle() {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">Privacy Policy</h1>
        <p className="esi-careers-role__meta">
          Effective {ESI_LEGAL.lastUpdated}. Operator: {ESI_LEGAL.operator} (&quot;Esi,&quot; &quot;we,&quot; &quot;us&quot;).
        </p>
      </header>
      <div className="esi-careers-role__prose">
        <p>
          This policy explains what we collect, why, and what you can choose. It sits with the{" "}
          <Link href="/legal/terms">Terms of Service</Link>.
        </p>
        <p>The words are short on purpose. The rules are still real.</p>
        <p>It covers tryesi.com, Desk, Doud, APIs, email, booking, beta, careers, and sales.</p>

        <Section title="1. Who we are">
          <p>The controller is {ESI_LEGAL.operator}.</p>
          <p>We operate tryesi.com.</p>
          <p>
            Privacy requests: <a href={`mailto:${ESI_LEGAL.supportEmail}`}>{ESI_LEGAL.supportEmail}</a>.
          </p>
        </Section>

        <Section title="2. Your rights">
          <p>Depending on where you live, you may ask to access, correct, delete, or export personal information.</p>
          <p>You may object to or restrict some processing.</p>
          <p>You may withdraw a yes where the processing was based on that yes.</p>
          <p>California and similar US laws may add rights about sale, share, and sensitive data.</p>
          <p>EU and UK law, and China PIPL, may add rights and require a legal basis.</p>
          <p>Email us from the address on your account. We may verify you first.</p>
          <p>You can update a profile in the product where that screen exists.</p>
          <p>Billing is managed in the Stripe customer portal.</p>
          <p>Marketing email, if we send it, has an unsubscribe link.</p>
          <p>Security and billing messages are part of the service.</p>
        </Section>

        <Section title="3. How we use information">
          <p>We use it to provide, secure, and improve the service.</p>
          <p>That includes sign-in, sync, timelines, collaboration, and support.</p>
          <p>We use it to take payment, prevent fraud, and enforce the Terms and Usage limits.</p>
          <p>We use it to send transactional email and SMS you asked for.</p>
          <p>We use it for beta, careers, and sales flows you opt into.</p>
          <p>We may look at reliability and product use in aggregate or de-identified form.</p>
          <p>We use it to follow the law and to protect rights, safety, and security.</p>
          <p>We do not sell your personal information for money.</p>
        </Section>

        <Section title="4. Your work and training">
          <p>We keep how you build: the command, whether it is 2D or 3D, and the counts.</p>
          <p>That record is filed under you.</p>
          <p>If you are on a seat, it is also filed under your team and your company.</p>
          <p>We use that record to run Doud and to improve it.</p>
          <p>We do not copy the shape itself for training until you say yes.</p>
          <p>If you sit on a team or a company seat, the company must say yes too.</p>
          <p>Until both yeses exist, we keep the build record only. We do not make the shape copy.</p>
          <p>A shape copy is stored only for that person, that team, and that company.</p>
          <p>One company&apos;s shapes are never mixed into another company&apos;s training.</p>
          <p>We do not use your files to train public third-party foundation models.</p>
          <p>We do not sell these copies.</p>
          <p>Encrypted Lines are never read for training or for this record.</p>
          <p>If you say no later, we delete the shape copies.</p>
          <p>The same if you leave a seat, or if a vault is deleted.</p>
          <p>You can say yes or no on the Team page, after you scroll this policy to the end.</p>
        </Section>

        <Section title="5. Security">
          <p>We use administrative, technical, and organizational measures that fit the service.</p>
          <p>That includes access controls and encrypted transport where that is standard.</p>
          <p>No method of storage or transit is perfectly secure.</p>
          <p>You keep your credentials and your local files safe.</p>
        </Section>

        <Section title="6. What we collect">
          <p>Account: name, email, handle, password or sign-in tokens, and profile settings.</p>
          <p>Billing: subscription status and payment metadata at Stripe. We do not store full card numbers.</p>
          <p>Vaults: project metadata, commits, file names you pair, previews, and settings needed to run the product.</p>
          <p>Doud: connection events, vault binding, and timeline metadata that links the host to your account.</p>
          <p>We do not send raw mesh bytes to marketing analytics.</p>
          <p>Messages you send in the product, support notes, careers applications, and booking details you give us.</p>
          <p>Device and logs: IP address, browser or app type, approximate location from IP, cookies, and security events.</p>
        </Section>

        <Section title="7. Who we share with">
          <p>We share with processors who help us run Esi, under contracts that limit their use.</p>
          <p>Examples: hosting and database, payments at Stripe, email and SMS, scheduling you book, and error monitoring we turn on.</p>
          <p>We may share if the law requires it, or to stop harm or fraud.</p>
          <p>We may share in a merger or sale of assets, with safeguards.</p>
          <p>A team admin sees only what that role needs.</p>
        </Section>

        <Section title="8. Cookies">
          <p>We use cookies for sign-in, security, preferences, and measuring how the site is used.</p>
          <p>You can control cookies in your browser.</p>
          <p>Blocking some cookies can break sign-in.</p>
        </Section>

        <Section title="9. How long we keep it">
          <p>We keep account, vault, and billing records while the account is active.</p>
          <p>We also keep them as needed for disputes, agreements, and legal or accounting duties.</p>
          <p>When you cancel, new Doud sync and paid cloud features stop, as the Terms say.</p>
          <p>Stored timeline data may remain until you delete it or we purge it.</p>
          <p>Shape copies made for training are deleted when you revoke, when you leave the seat, or when the vault is deleted.</p>
          <p>You may request deletion as described in Your rights.</p>
        </Section>

        <Section title="10. International transfers">
          <p>Esi is operated from the United States.</p>
          <p>If you access from another country, your information may be processed in the United States.</p>
          <p>Where the law requires a safeguard, we use the ones our providers offer, or a contract.</p>
          <p>
            An enterprise customer can ask about a data processing addendum via <Link href="/contact-sales">contact sales</Link>.
          </p>
        </Section>

        <Section title="11. Children">
          <p>Esi is not directed to children under 16, or a higher age if your place requires it.</p>
          <p>We do not knowingly collect personal information from children.</p>
          <p>If you believe a child gave us information, email us and we will delete it.</p>
        </Section>

        <Section title="12. Changes">
          <p>We may update this policy.</p>
          <p>We will post the new version here and change the effective date.</p>
          <p>For a material change we may also email you or show a notice in the product.</p>
          <p>Where the law requires a fresh yes, we will ask for it.</p>
        </Section>

        <Section title="13. Plain recap">
          <p>Who: {ESI_LEGAL.operator}.</p>
          <p>Sale for money: no.</p>
          <p>How you build: we keep the command, 2D or 3D, and the counts.</p>
          <p>The shape copy: only after you say yes, and after your company says yes if you are on its seat.</p>
          <p>Other companies: never trained on your company&apos;s shapes.</p>
          <p>Encrypted Lines: never read.</p>
          <p>Say no later: we delete the shape copies.</p>
        </Section>

        <Section title="14. Contact">
          <p>
            Privacy questions: <a href={`mailto:${ESI_LEGAL.supportEmail}`}>{ESI_LEGAL.supportEmail}</a>.
          </p>
          <p>
            Legal hub: <Link href="/legal">/legal</Link>.
          </p>
        </Section>
      </div>
    </article>
  );
}

export default function PrivacyPage() {
  return (
    <>
      <DoudPrivacyArticle />
      <footer className="esi-careers-role__footer">
        <Link href="/legal/terms" className="esi-changelog-index__link">
          Terms
        </Link>
      </footer>
    </>
  );
}

function DoudPrivacyArticle() {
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
