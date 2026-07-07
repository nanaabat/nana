import type { Metadata } from "next";
import Link from "next/link";
import { BETA_PRICE_USD } from "@/types/billing";

export const metadata: Metadata = {
  title: "Usage limits | Esi",
  description: "Fair-use limits and beta capacity for Esi, Echo for Rhino, and hosted cloud sync.",
};

const LAST_UPDATED = "July 4, 2026";

export default function UsageLimitsPage() {
  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Usage limits</h1>
        <p className="text-xs text-[var(--esi-text-muted)]">Last updated: {LAST_UPDATED}</p>
        <p className="text-sm leading-relaxed text-[var(--esi-text-muted)]">
          Esi is in paid beta. Limits below keep the service reliable for everyone while we scale
          toward studio and team plans. We update this page when limits change.
        </p>
      </header>

      <div className="space-y-5 text-sm leading-relaxed text-[var(--esi-text-muted)]">
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--esi-text)]">Plans (beta)</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong className="text-[var(--esi-text)]">Free</strong> — public profile, explore
              feed, messaging. No Echo cloud sync or private vault timeline.
            </li>
            <li>
              <strong className="text-[var(--esi-text)]">Pro (beta)</strong> — ${BETA_PRICE_USD}
              /month + tax. Web workspace, Esi desk, Echo for Rhino, hosted timeline sync, branch &
              merge workflows. Invite code required during beta.
            </li>
            <li>
              Higher tiers (Pro+, Teams, Enterprise) are listed on{" "}
              <Link href="/pricing" className="underline hover:text-[var(--esi-text)]">
                pricing
              </Link>{" "}
              as coming soon.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--esi-text)]">Echo for Rhino</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Windows only — Rhino 7 or 8.</li>
            <li>
              One Echo Setup per PC you model on. Install from{" "}
              <Link href="/echo" className="underline hover:text-[var(--esi-text)]">
                /echo
              </Link>{" "}
              while signed in.
            </li>
            <li>
              Requires an active Pro subscription and network access to Esi cloud (online-first
              during beta).
            </li>
            <li>
              Multiple PCs per account are supported — use the same saved{" "}
              <code className="text-xs">.3dm</code> or linked vault so history stays unified.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--esi-text)]">Fair use (beta)</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Reasonable personal or studio use — no automated scraping or abuse of APIs.</li>
            <li>
              Hosted cloud sync is shared infrastructure. Very large vaults or extreme record rates
              may be throttled; we will contact you before hard limits apply.
            </li>
            <li>
              Beta features (Land, merge, collaborators) may change or be briefly unavailable
              during deploys.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--esi-text)]">Cancellation</h2>
          <p>
            Cancel anytime from{" "}
            <Link href="/billing" className="underline hover:text-[var(--esi-text)]">
              billing
            </Link>
            . Access continues through the paid period. See{" "}
            <Link href="/legal/terms#subscription" className="underline hover:text-[var(--esi-text)]">
              Terms → Subscription
            </Link>
            .
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[var(--esi-text)]">Questions</h2>
          <p>
            Pricing FAQ:{" "}
            <Link href="/pricing#faq" className="underline hover:text-[var(--esi-text)]">
              /pricing#faq
            </Link>
            . Legal hub:{" "}
            <Link href="/legal" className="underline hover:text-[var(--esi-text)]">
              /legal
            </Link>
            .
          </p>
        </section>
      </div>
    </article>
  );
}
