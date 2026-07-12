import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Esi",
  description: "Privacy Policy for Esi websites, apps, Echo, and related services.",
};

const LAST_UPDATED = "July 12, 2026";
const PRIVACY_EMAIL = "support@esi.design";

export default function PrivacyPage() {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">Privacy Policy</h1>
        <p className="esi-careers-role__meta">Last updated: {LAST_UPDATED}</p>
        <p className="esi-beta-program__alert">
          <strong>Beta product.</strong> This policy describes how we handle information today. Counsel may refine it
          as we expand; material changes will appear here with an updated date. Read together with our{" "}
          <Link href="/legal/terms">Terms of Service</Link>.
        </p>
      </header>

      <div className="esi-careers-role__prose">
        <p>
          This Privacy Policy explains how Aba, Inc doing business as Esi (&quot;Esi&quot;, &quot;we&quot;,
          &quot;us&quot;) collects, uses, shares, and protects information when you use tryesi.com, related apps
          (including Esi Desktop and Echo for Rhino), APIs, emails, booking, beta, careers, and sales surfaces.
        </p>

        <section id="controller">
          <h2>1. Who we are</h2>
          <p>
            Controller: <strong>Aba, Inc</strong> (Esi), operating tryesi.com. Privacy requests:{" "}
            <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>.
          </p>
        </section>

        <section id="collect">
          <h2>2. Information we collect</h2>
          <p>Depending on how you use Esi, we may process:</p>
          <ul>
            <li>
              <strong>Account &amp; identity:</strong> name, email, handle, password or OAuth tokens (e.g. Google),
              profile and portfolio settings.
            </li>
            <li>
              <strong>Billing:</strong> subscription status, invite attribution, and payment metadata processed by
              Stripe. We do not store full card numbers on our servers.
            </li>
            <li>
              <strong>Product &amp; vault data:</strong> project/vault metadata, commits and timeline events, file
              names and paths you pair, previews, branch/merge activity, and settings needed to run Studio, desk, and
              Echo.
            </li>
            <li>
              <strong>Echo / Rhino:</strong> connection and session events, vault binding, and timeline metadata
              needed to link Rhino to your account. We do not send raw mesh geometry to marketing analytics endpoints
              by default.
            </li>
            <li>
              <strong>Communications:</strong> messages you send in-product, beta/lounge content you post, support
              and issue reports, careers applications, contact-sales and booking details, phone numbers you provide
              for reminders.
            </li>
            <li>
              <strong>Device &amp; logs:</strong> IP address, browser/app type, approximate location from IP, cookies
              or similar IDs, crash and diagnostic logs, and security/auth events.
            </li>
            <li>
              <strong>Head Lead / contractor program (if applicable):</strong> application data, agreement status,
              invite attribution, and payout records needed to run the program.
            </li>
          </ul>
        </section>

        <section id="use">
          <h2>3. How we use information</h2>
          <ul>
            <li>Provide, secure, and improve the service (auth, sync, timelines, collaboration, support).</li>
            <li>Process subscriptions, prevent fraud, and enforce <Link href="/legal/terms">Terms</Link> and{" "}
              <Link href="/legal/usage-limits">Usage limits</Link>.</li>
            <li>Send transactional email/SMS (invites, agreements, booking, billing, security).</li>
            <li>Operate beta, careers, and sales workflows you opt into.</li>
            <li>Analyze reliability and product usage in aggregate or de-identified form where practical.</li>
            <li>Comply with law, respond to lawful requests, and protect rights, safety, and security.</li>
          </ul>
          <p>
            We do not sell your personal information for money. We do not use your design files to train public
            third-party foundation models unless we obtain a separate written agreement stating otherwise.
          </p>
        </section>

        <section id="processors">
          <h2>4. Service providers &amp; sharing</h2>
          <p>
            We share information with processors who help us run Esi, under contracts that limit use to providing
            their services, for example:
          </p>
          <ul>
            <li>Hosting, database, and auth infrastructure (e.g. Vercel, Supabase)</li>
            <li>Payments (Stripe)</li>
            <li>Email and SMS delivery</li>
            <li>Scheduling / video for intro or interview calls you book (e.g. calendar and Zoom-related tooling)</li>
            <li>Error monitoring or analytics we enable for reliability</li>
          </ul>
          <p>
            We may also share information if required by law, to protect Esi or others from harm or fraud, or in
            connection with a merger, financing, or sale of assets (with appropriate safeguards). Head Leads and team
            admins only see information needed for their role.
          </p>
        </section>

        <section id="cookies">
          <h2>5. Cookies &amp; similar technologies</h2>
          <p>
            We use cookies and similar technologies for sign-in sessions, security, preferences, and measuring how
            the site is used. You can control cookies in your browser; disabling some cookies may break sign-in or
            core features.
          </p>
        </section>

        <section id="retention">
          <h2>6. Retention</h2>
          <p>
            We retain account, vault, and billing records for as long as your account is active and as needed to
            provide the service, resolve disputes, enforce agreements, and meet legal or accounting requirements.
            When you cancel a subscription, we stop new Echo sync and paid cloud features as described in the{" "}
            <Link href="/legal/terms#subscription">Terms</Link>; stored timeline data may remain until you delete it
            or we purge it under our retention practices. You may request deletion as described below.
          </p>
        </section>

        <section id="security">
          <h2>7. Security</h2>
          <p>
            We use administrative, technical, and organizational measures appropriate to the nature of the service
            (including access controls and encrypted transport where standard). No method of transmission or storage
            is completely secure; you are responsible for safeguarding your credentials and local files.
          </p>
        </section>

        <section id="international">
          <h2>8. International transfers</h2>
          <p>
            Esi is operated from the United States. If you access the service from other countries (including the EU,
            UK, or China), your information may be processed in the United States or other locations where our
            providers operate. Where required, we use appropriate transfer safeguards offered by our providers or
            additional contractual measures. Enterprise customers may request a DPA discussion via{" "}
            <Link href="/contact-sales">contact sales</Link>.
          </p>
        </section>

        <section id="rights">
          <h2>9. Your rights &amp; choices</h2>
          <p>
            Depending on where you live, you may have rights to access, correct, delete, or export personal
            information; to object to or restrict certain processing; to withdraw consent where processing is
            consent-based; and to opt out of certain sharing. California and similar US state laws may provide
            additional rights regarding sale/share and sensitive data. EU/UK GDPR and China PIPL may provide further
            rights and require specific legal bases for processing.
          </p>
          <p>
            To exercise rights, email <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a> from the address on your
            account. We may verify your identity before responding. You may also update profile information in-product
            where available, and manage billing via the Stripe customer portal linked from billing settings.
          </p>
          <p>
            Marketing emails (if any) include unsubscribe. Transactional and security messages are required for the
            service.
          </p>
        </section>

        <section id="children">
          <h2>10. Children</h2>
          <p>
            Esi is not directed to children under 16 (or the higher age required in your jurisdiction). We do not
            knowingly collect personal information from children. If you believe a child provided information,
            contact us and we will take appropriate steps to delete it.
          </p>
        </section>

        <section id="echo-cancel">
          <h2>11. Echo &amp; cancellation</h2>
          <p>
            If you use Echo, we process the timeline and connection data described above to provide the product.
            When your paid access ends, new Echo sync and cloud capture stop as described in the Terms. Local Rhino
            files remain on your machine under your control.
          </p>
        </section>

        <section id="changes">
          <h2>12. Changes</h2>
          <p>
            We may update this Privacy Policy. We will post the revised version on this page and update the
            &quot;Last updated&quot; date. For material changes, we may also notify you by email or in-product notice
            where appropriate. Continued use after the effective date means you acknowledge the updated policy.
            Where law requires affirmative consent, we will ask for it.
          </p>
        </section>

        <section id="contact">
          <h2>13. Contact</h2>
          <p>
            Privacy questions and requests: <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>. Legal hub:{" "}
            <Link href="/legal">/legal</Link>.
          </p>
        </section>
      </div>

      <footer className="esi-careers-role__footer">
        <Link href="/legal/terms" className="esi-changelog-index__link">
          Terms
        </Link>
        {" · "}
        <Link href="/legal/installer-agreement" className="esi-changelog-index__link">
          Installer license
        </Link>
        {" · "}
        <Link href="/legal" className="esi-changelog-index__link">
          Legal home
          <span aria-hidden> →</span>
        </Link>
      </footer>
    </article>
  );
}
