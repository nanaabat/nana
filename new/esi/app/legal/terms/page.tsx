import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | Esi",
  description: "Terms of Service for Esi.",
};

export default function TermsPage() {
  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Terms of Service</h1>
        <p className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-sm text-[var(--esi-text)]">
          <strong>Draft placeholder</strong> — replace with counsel-approved terms before a wide production launch.
        </p>
      </header>
      <div className="space-y-4 text-sm leading-relaxed text-[var(--esi-text-muted)]">
        <p>
          These Terms of Service govern your use of Esi websites, APIs, and applications (including Esi Desktop) offered
          by Aba, Inc (&quot;we&quot;, &quot;us&quot;). By using Esi, you agree to these terms and our{" "}
          <Link href="/legal/privacy" className="text-[var(--esi-accent)] underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </p>
        <p>
          <strong className="text-[var(--esi-text)]">Service.</strong> We may change, suspend, or discontinue features
          with reasonable notice where practicable. You are responsible for your account security and for content you
          submit.
        </p>
        <p>
          <strong className="text-[var(--esi-text)]">Disclaimer.</strong> The service is provided &quot;as is&quot;
          without warranties to the fullest extent permitted by law.
        </p>
        <p>
          <strong className="text-[var(--esi-text)]">Contact.</strong> For legal notices, use the contact information
          published on your production site when available.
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
