import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | Esi",
  description: "Terms of Service for Esi, including Echo beta and subscription.",
};

const LAST_UPDATED = "July 2, 2026";

export default function TermsPage() {
  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Terms of Service</h1>
        <p className="text-xs text-[var(--esi-text-muted)]">Last updated: {LAST_UPDATED}</p>
        <p className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-sm text-[var(--esi-text)]">
          <strong>Beta product.</strong> Echo and paid beta features are pre-release. Terms below
          describe current behavior; we update this page when the product changes. Have counsel
          review before a wide commercial launch.
        </p>
      </header>

      <div className="space-y-5 text-sm leading-relaxed text-[var(--esi-text-muted)]">
        <p>
          These Terms govern your use of Esi websites, APIs, and applications (including Esi Desktop
          and Echo for Rhino) offered by Aba, Inc (&quot;Esi&quot;, &quot;we&quot;, &quot;us&quot;).
          By using Esi or subscribing, you agree to these terms and our{" "}
          <Link href="/legal/privacy" className="text-[var(--esi-accent)] underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </p>

        <section id="service" className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--esi-text)]">Service</h2>
          <p>
            Esi provides design portfolio, collaboration, and geometric memory tools. Features may
            change, be limited, or be withdrawn during beta. We may suspend access for abuse,
            non-payment, or security reasons.
          </p>
        </section>

        <section id="echo" className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--esi-text)]">Echo (Rhino connector)</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              Echo is a Rhino 7/8 plugin that records model history to your Esi timeline (Time
              Machine). It requires a one-time install on each Windows PC you use.
            </li>
            <li>
              Install is through Echo Setup (<code className="text-xs">EchoSetup-v*.cmd</code>)
              from{" "}
              <Link href="/echo" className="text-[var(--esi-accent)] underline underline-offset-2">
                /echo
              </Link>{" "}
              while signed in — one double-click per PC. Manual install: drag{" "}
              <code className="text-xs">Ooo.Rhino.rhp</code> into Rhino.
            </li>
            <li>
              Echo depends on hosted infrastructure (Esi web + OOO cloud). Outages may pause
              recording or sync without liability for lost work in Rhino — keep your usual .3dm
              saves.
            </li>
            <li>
              Echo is not affiliated with McNeel &amp; Associates. Rhinoceros is a trademark of
              McNeel. You must comply with your Rhino license.
            </li>
          </ul>
        </section>

        <section id="subscription" className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--esi-text)]">
            Subscription, billing &amp; cancellation
          </h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              Paid beta is billed through Stripe (monthly or as shown at checkout). Prices may
              include applicable taxes at checkout.
            </li>
            <li>
              <strong>Cancel anytime:</strong> Billing → Manage billing (Stripe Customer Portal) →
              cancel. Cancellation stops future charges; it does not automatically delete your
              account or project data.
            </li>
            <li>
              <strong>When subscription ends:</strong> Echo in Rhino disconnects within about 15
              minutes and will not reconnect until you resubscribe. New plugin downloads and cloud
              sync are blocked. Existing timeline data on Esi generally remains accessible
              according to your plan and retention settings, but live Echo capture stops
              immediately.
            </li>
            <li>
              Optional local cleanup: delete <code className="text-xs">%USERPROFILE%\.esi\config.json</code>{" "}
              and remove the plugin in Rhino → Tools → Plug-in Manager.
            </li>
            <li>
              Refunds: unless required by law or stated at checkout, fees are non-refundable after
              the billing period begins. Contact us for billing disputes.
            </li>
          </ul>
        </section>

        <section id="data" className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--esi-text)]">Your content</h2>
          <p>
            You retain rights to models and content you upload. You grant Esi a license to host,
            process, and display that content to provide the service (including team timelines and
            Echo sync). Do not upload unlawful content or others&apos; work without permission.
          </p>
        </section>

        <section id="disclaimer" className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--esi-text)]">
            Disclaimer &amp; limitation of liability
          </h2>
          <p>
            THE SERVICE AND ECHO ARE PROVIDED &quot;AS IS&quot; AND &quot;AS AVAILABLE&quot; WITHOUT
            WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING MERCHANTABILITY, FITNESS FOR A
            PARTICULAR PURPOSE, AND NON-INFRINGEMENT. TO THE MAXIMUM EXTENT PERMITTED BY LAW, ESI
            IS NOT LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR
            LOST PROFITS, DATA, OR GOODWILL, ARISING FROM USE OF THE SERVICE OR ECHO. OUR TOTAL
            LIABILITY FOR ANY CLAIM IN THE TWELVE MONTHS BEFORE THE CLAIM IS LIMITED TO THE AMOUNT
            YOU PAID US IN THAT PERIOD (OR USD $100 IF YOU PAID NOTHING).
          </p>
        </section>

        <section id="changes" className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--esi-text)]">Changes</h2>
          <p>
            We may update these terms. Material changes will be reflected by the &quot;Last
            updated&quot; date. Continued use after changes constitutes acceptance. If you disagree,
            cancel your subscription and stop using the service.
          </p>
        </section>

        <section id="contact" className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--esi-text)]">Contact</h2>
          <p>For legal or billing questions, use the contact method published on your deployment.</p>
        </section>
      </div>

      <p className="text-xs text-[var(--esi-text-muted)]">
        <Link href="/legal/installer-agreement" className="underline hover:text-[var(--esi-text)]">
          Installer license
        </Link>
        {" · "}
        <Link href="/legal/privacy" className="underline hover:text-[var(--esi-text)]">
          Privacy
        </Link>
        {" · "}
        <Link href="/legal" className="underline hover:text-[var(--esi-text)]">
          Legal home
        </Link>
      </p>
    </article>
  );
}
