import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Legal | Esi",
  description: "License agreement, terms of service, and privacy policy for Esi.",
};

export default function LegalIndexPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Legal</h1>
        <p className="mt-2 text-sm text-[var(--esi-text-muted)]">
          Documents for the Esi web app and Esi Desktop (Windows installer).
        </p>
      </div>
      <ul className="space-y-4 text-sm">
        <li className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
          <Link href="/legal/installer-agreement" className="font-medium text-[var(--esi-text)] hover:underline">
            License Agreement (installer)
          </Link>
          <p className="mt-1 text-[var(--esi-text-muted)]">
            Same substance as the first page of the Windows Setup wizard. Read this before you run the downloaded{" "}
            <code className="rounded bg-[var(--esi-bg)] px-1 py-0.5 text-xs">.exe</code>.
          </p>
        </li>
        <li className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
          <Link href="/legal/terms" className="font-medium text-[var(--esi-text)] hover:underline">
            Terms of Service
          </Link>
          <p className="mt-1 text-[var(--esi-text-muted)]">
            Rules for Esi, Echo (Rhino), subscriptions, cancellation, and beta disclaimers.
          </p>
        </li>
        <li className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
          <Link href="/legal/usage-limits" className="font-medium text-[var(--esi-text)] hover:underline">
            Usage limits
          </Link>
          <p className="mt-1 text-[var(--esi-text-muted)]">
            Beta plans, Echo for Rhino requirements, fair use, and cancellation pointers.
          </p>
        </li>
        <li className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
          <Link href="/legal/privacy" className="font-medium text-[var(--esi-text)] hover:underline">
            Privacy Policy
          </Link>
          <p className="mt-1 text-[var(--esi-text-muted)]">How we handle data when you use Esi.</p>
        </li>
        <li className="rounded-xl border border-[var(--esi-border)] bg-[var(--esi-surface)] p-5">
          <Link href="/echo" className="font-medium text-[var(--esi-text)] hover:underline">
            Echo for Rhino (product)
          </Link>
          <p className="mt-1 text-[var(--esi-text-muted)]">
            Install Echo, authorize your PC, and connect Rhino to your Esi timeline.
          </p>
        </li>
      </ul>
      <p className="text-xs text-[var(--esi-text-muted)]">
        Desktop download:{" "}
        <Link href="/download/desktop" className="underline hover:text-[var(--esi-text)]">
          /download/desktop
        </Link>
        {" · "}
        Echo setup:{" "}
        <Link href="/echo" className="underline hover:text-[var(--esi-text)]">
          /echo
        </Link>
      </p>
    </div>
  );
}
