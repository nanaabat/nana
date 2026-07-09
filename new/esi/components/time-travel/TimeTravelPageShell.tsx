import type { ReactNode } from "react";
import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";

type Props = {
  children: ReactNode;
};

export function TimeTravelPageShell({ children }: Props) {
  return (
    <div className="esi-tt-page min-h-screen bg-[var(--esi-bg)] text-[var(--esi-text)]">
      <header className="esi-tt-page__header">
        <div className="esi-tt-page__header-inner">
          <EsiHomeLink className="esi-tt-page__logo" aria-label="Esi home">
            <EsiLogo />
          </EsiHomeLink>
          <nav className="esi-tt-page__nav" aria-label="Time travel">
            <Link href="/#time-travel">On landing</Link>
            <Link href="/time-travel">Team notes</Link>
            <Link href="/changelog">Changelog</Link>
            <Link href="/careers">Careers</Link>
          </nav>
        </div>
      </header>
      <main className="esi-tt-page__main">{children}</main>
    </div>
  );
}
