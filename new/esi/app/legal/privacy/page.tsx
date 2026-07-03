import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Esi",
  description: "Privacy Policy for Esi.",
};

export default function PrivacyPage() {
  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Privacy Policy</h1>
        <p className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-sm text-[var(--esi-text)]">
          <strong>Beta product.</strong> Last updated July 2, 2026. Replace with counsel-approved
          policy before a wide production launch.
        </p>
      </header>
      <div className="space-y-4 text-sm leading-relaxed text-[var(--esi-text-muted)]">
        <p>
          This Privacy Policy describes how Aba, Inc (&quot;we&quot;) handles information when you use Esi websites and
          applications (including Esi Desktop). It should be read together with our{" "}
          <Link href="/legal/terms" className="text-[var(--esi-accent)] underline underline-offset-2">
            Terms of Service
          </Link>
          .
        </p>
        <p>
          <strong className="text-[var(--esi-text)]">Echo &amp; Rhino.</strong> If you use Echo, we
          process model timeline metadata, connection events, and account tokens needed to link Rhino
          to your Esi project. The plugin does not send raw mesh bytes to analytics endpoints by
          default.
        </p>
        <p>
          <strong className="text-[var(--esi-text)]">When you cancel.</strong> We stop new Echo sync
          and cloud access tied to your subscription. Data already stored may be retained per your
          plan and our Terms; see{" "}
          <Link href="/legal/terms#subscription" className="text-[var(--esi-accent)] underline underline-offset-2">
            Subscription &amp; cancellation
          </Link>
          .
        </p>
        <p>
          <strong className="text-[var(--esi-text)]">Retention &amp; security.</strong> We use reasonable safeguards
          appropriate to the service; retention depends on product settings and backend configuration.
        </p>
        <p>
          <strong className="text-[var(--esi-text)]">Changes.</strong> We may update this policy; the &quot;last
          updated&quot; date should be maintained on your production site.
        </p>
      </div>
      <p className="text-xs text-[var(--esi-text-muted)]">
        <Link href="/legal/installer-agreement" className="underline hover:text-[var(--esi-text)]">
          Installer license
        </Link>
        {" · "}
        <Link href="/legal" className="underline hover:text-[var(--esi-text)]">
          Legal home
        </Link>
      </p>
    </article>
  );
}
