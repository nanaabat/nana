import type { ReactNode } from "react";
import Link from "next/link";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--esi-bg)] text-[var(--esi-text)]">
      <div className="border-b border-[var(--esi-border)] px-6 py-4 md:px-10">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <EsiHomeLink className="text-sm font-semibold text-[var(--esi-text)] hover:underline">
            Esi
          </EsiHomeLink>          <nav className="flex flex-wrap gap-4 text-xs text-[var(--esi-text-muted)]">
            <Link href="/legal/installer-agreement" className="hover:text-[var(--esi-text)]">
              Installer license
            </Link>
            <Link href="/legal/terms" className="hover:text-[var(--esi-text)]">
              Terms
            </Link>
            <Link href="/legal/usage-limits" className="hover:text-[var(--esi-text)]">
              Usage limits
            </Link>
            <Link href="/legal/privacy" className="hover:text-[var(--esi-text)]">
              Privacy
            </Link>
            <Link href="/echo" className="hover:text-[var(--esi-text)]">
              Echo
            </Link>
          </nav>
        </div>
      </div>
      <div className="mx-auto max-w-3xl px-6 py-10 md:px-10 md:py-14">{children}</div>
    </div>
  );
}
