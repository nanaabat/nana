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
          <strong>Draft placeholder</strong> — replace with counsel-approved policy before a wide production launch.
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
          <strong className="text-[var(--esi-text)]">Data we process.</strong> Depending on features you use, this may
          include account identifiers (e.g. email), project content you upload, and technical diagnostics needed to run
          the service. Use configuration and documentation for your deployment (e.g. Supabase) for details.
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
