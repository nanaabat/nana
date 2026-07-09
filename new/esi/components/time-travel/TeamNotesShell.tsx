import type { ReactNode } from "react";
import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";

type Props = {
  children: ReactNode;
};

export function TeamNotesShell({ children }: Props) {
  return (
    <div className="esi-careers-page min-h-screen">
      <header className="esi-careers-page__header">
        <div className="esi-careers-page__header-inner">
          <EsiHomeLink className="esi-careers-page__logo" aria-label="Esi home">
            <EsiLogo />
          </EsiHomeLink>
          <nav className="esi-careers-page__nav" aria-label="Site">
            <Link href="/">Home</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/login">Sign in</Link>
          </nav>
        </div>
      </header>
      <div className="esi-careers-page__body esi-careers-page__body--detail">
        <aside className="esi-careers-page__sidebar" aria-label="Team notes">
          <Link href="/time-travel" className="esi-careers-page__sidebar-link">
            Team notes
          </Link>
        </aside>
        <main className="esi-careers-page__main">{children}</main>
      </div>
    </div>
  );
}
