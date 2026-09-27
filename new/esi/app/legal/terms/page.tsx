import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | Esi",
  description: "Terms of Service for Esi, including Echo beta and subscription.",
};

const LAST_UPDATED = "July 12, 2026";
const SUPPORT_EMAIL = "support@esi.design";

export default function TermsPage() {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">Terms of Service</h1>
        <p className="esi-careers-role__meta">Last updated: {LAST_UPDATED}</p>
      </header>

      <div className="esi-careers-role__prose">
        <p>
          These Terms govern your use of Esi websites, APIs, and applications (including Desk and Echo for
          Rhino) offered by Aba, Inc doing business as Esi (&quot;Esi&quot;, &quot;we&quot;, &quot;us&quot;). By
          creating an account, using Esi, or subscribing, you agree to these Terms and our{" "}
          <Link href="/legal/privacy">Privacy Policy</Link>. If you do not agree, do not use the service.
        </p>

        <section id="eligibility">
          <h2>Eligibility</h2>
          <p>
            You must be at least 18 years old (or the age of majority where you live) and able to form a binding
            contract. If you use Esi on behalf of an organization, you represent that you have authority to bind that
            organization. Product access may additionally require a valid invite or program acceptance.
          </p>
        </section>

        <section id="service">
          <h2>Service</h2>
          <p>
            Esi provides design portfolio, collaboration, and geometric memory tools on an invite-gated, pre-release
            basis. Features may change, be limited, or be withdrawn during beta. We may suspend access for abuse,
            non-payment, security risk, lack of authorization, or violation of these Terms. Plan-specific capacity is
            described in <Link href="/legal/usage-limits">Usage limits</Link>.
          </p>
        </section>

        <section id="echo">
          <h2>Doud (CAD adapter)</h2>
          <ul>
            <li>
              Doud (say dude) is the CAD adapter inside Rhino, Revit, and Illustrator. Echo, ORWD,
              Mist, Inum, and Trace are models inside Doud, not separate installs. Windows supports
              Rhino 7 and 8; macOS supports Rhino 8. Install Doud once on each computer you use.
            </li>
            <li>
              Install from <Link href="/echo">/echo</Link> or{" "}
              <Link href="/models/ooo">/models/ooo</Link> while signed in (Windows{" "}
              <code>.cmd</code>). The parking permit (device lease) is the PC session after first
              link. Manual install: drag <code>Ooo.Rhino.rhp</code> into Rhino.
            </li>
            <li>
              Doud depends on hosted infrastructure (Esi web + OOO cloud). Outages may pause recording
              or sync without liability for lost work in Rhino. Keep your usual .3dm saves.
            </li>
            <li>
              Doud is not affiliated with McNeel &amp; Associates. Rhinoceros is a trademark of McNeel.
              You must comply with your Rhino license.
            </li>
          </ul>
        </section>

        <section id="subscription">
          <h2>Subscription, billing &amp; cancellation</h2>
          <ul>
            <li>
              Paid beta is billed through Stripe (monthly or as shown at checkout). Prices may include applicable taxes
              at checkout.
            </li>
            <li>
              Cancel anytime: Billing → Manage billing (Stripe Customer Portal) → cancel. Cancellation stops future
              charges; it does not automatically delete your account or project data.
            </li>
            <li>
              When subscription ends: Echo in Rhino disconnects within about 15 minutes and will not reconnect until you
              resubscribe. New plugin downloads and cloud sync are blocked. Existing timeline data on Esi generally
              remains accessible according to your plan and retention settings, but live Echo capture stops immediately.
            </li>
            <li>
              Optional local cleanup: delete <code>%USERPROFILE%\.esi\config.json</code> and remove the plugin in Rhino
              → Tools → Plug-in Manager.
            </li>
            <li>
              Refunds: unless required by law or stated at checkout, fees are non-refundable after the billing period
              begins. Contact us for billing disputes.
            </li>
          </ul>
        </section>

        <section id="data">
          <h2>Your content</h2>
          <p>
            You retain rights to models and content you upload. You grant Esi a worldwide, non-exclusive license to
            host, process, transmit, and display that content solely to provide and secure the service (including team
            timelines and Echo sync). You represent that you have the rights needed to upload and share that content.
            Do not upload unlawful content or others&apos; work without permission.
          </p>
        </section>

        <section id="acceptable-use">
          <h2>Acceptable use</h2>
          <ul>
            <li>Do not break the law, infringe others&apos; rights, or upload unlawful or unauthorized content.</li>
            <li>Do not attempt unauthorized access, probe, scrape, overload, or disrupt the service or other users.</li>
            <li>Do not resell access, share accounts, or misuse invite codes.</li>
            <li>Do not reverse engineer the service except where applicable law forbids that restriction.</li>
            <li>Follow fair-use and capacity rules in <Link href="/legal/usage-limits">Usage limits</Link>.</li>
          </ul>
        </section>

        <section id="beta-programs">
          <h2>Beta &amp; program agreements</h2>
          <p>
            Paid beta participants and Head Beta Leads may also be bound by separate program agreements we send
            privately (sign-to-accept). Those documents are not published on the public legal hub. Where those
            agreements conflict with these Terms on confidentiality, Feedback IP, or contractor pay, the more specific
            agreement controls. We keep a record of each person&apos;s acceptance when they submit.
          </p>
        </section>

        <section id="invite-only">
          <h2>Invite-only beta (not public GA)</h2>
          <p>
            tryesi.com and related Esi surfaces may be publicly reachable for information, but the product is not a
            generally available public service yet. Paid features, Echo cloud sync, Studio vaults, and similar
            capabilities require an authorized invite or approval. Pre-release software can break, lose data, change, or
            stop without notice. If you use Esi during beta, you do so at your own risk, subject to these Terms
            (including the AS IS disclaimer and liability limits below).
          </p>
          <p>
            The website at tryesi.com (and related hosts) may be visible on the public internet for marketing,
            documentation, and account flows. That does not mean Esi is offered for unrestricted public use. Access to
            paid beta, Echo cloud sync, private timelines, and other product features is limited to people we invite or
            approve (for example via invite code, beta agreement, or Head Lead attribution). We may refuse, revoke, or
            limit access at any time. Browsing public pages does not create a right to product access, uptime, or
            support beyond what these Terms and your plan expressly provide.
          </p>
          <p>
            Use at your own risk. During beta you acknowledge that the service is experimental, may be unreliable, and
            may result in loss of work or data. Keep local backups of your design files (including usual .3dm and other
            CAD saves). Our liability remains limited as stated in the Disclaimer section below.
          </p>
        </section>

        <section id="disclaimer">
          <h2>Disclaimer &amp; limitation of liability</h2>
          <p>
            THE SERVICE AND ECHO ARE PROVIDED &quot;AS IS&quot; AND &quot;AS AVAILABLE&quot; WITHOUT WARRANTIES OF ANY
            KIND, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.
            TO THE MAXIMUM EXTENT PERMITTED BY LAW, ESI IS NOT LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL,
            OR PUNITIVE DAMAGES, OR LOST PROFITS, DATA, OR GOODWILL, ARISING FROM USE OF THE SERVICE OR ECHO. OUR TOTAL
            LIABILITY FOR ANY CLAIM IN THE TWELVE MONTHS BEFORE THE CLAIM IS LIMITED TO THE AMOUNT YOU PAID US IN THAT
            PERIOD (OR USD $100 IF YOU PAID NOTHING).
          </p>
          <p>
            Some jurisdictions do not allow certain warranty disclaimers or liability limits. In those places, our
            liability is limited to the maximum extent permitted by applicable law.
          </p>
        </section>

        <section id="indemnity">
          <h2>Indemnity</h2>
          <p>
            To the maximum extent permitted by law, you will defend and indemnify Aba, Inc and its affiliates against
            claims, damages, and expenses (including reasonable attorneys&apos; fees) arising from your content, your
            misuse of the service, or your violation of these Terms or applicable law.
          </p>
        </section>

        <section id="changes">
          <h2>Changes</h2>
          <p>
            We may update these Terms. We will post the revised Terms on this page and update the &quot;Last
            updated&quot; date. For material changes, we may also notify you by email or in-product notice. If you
            continue using the service after the effective date, you accept the updated Terms, except where applicable
            law requires a different form of consent. If you disagree, cancel your subscription and stop using the
            service.
          </p>
        </section>

        <section id="law">
          <h2>Governing law &amp; venue</h2>
          <p>
            These Terms are governed by the laws of the State of Delaware, USA, excluding conflict-of-law rules,
            except where mandatory consumer protection laws in your country of residence require otherwise. Subject to
            those mandatory protections, exclusive venue for disputes arising out of these Terms lies in the state or
            federal courts located in Delaware, and you consent to personal jurisdiction there.
          </p>
        </section>

        <section id="general">
          <h2>General</h2>
          <ul>
            <li>If a provision is unenforceable, the rest remains in effect.</li>
            <li>Failure to enforce a provision is not a waiver.</li>
            <li>
              You may not assign these Terms without our consent; we may assign them in connection with a corporate
              transaction.
            </li>
            <li>
              These Terms, the Privacy Policy, Usage limits, and any applicable program agreement are the entire
              agreement between you and us regarding the service.
            </li>
          </ul>
        </section>

        <section id="contact">
          <h2>Contact</h2>
          <p>
            Legal or billing questions: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Billing portal:{" "}
            <Link href="/billing">/billing</Link>. Legal hub: <Link href="/legal">/legal</Link>.
          </p>
        </section>
      </div>

      <footer className="esi-careers-role__footer">
        <Link href="/legal/installer-agreement" className="esi-changelog-index__link">
          Installer license
        </Link>
        {" · "}
        <Link href="/legal/privacy" className="esi-changelog-index__link">
          Privacy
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
