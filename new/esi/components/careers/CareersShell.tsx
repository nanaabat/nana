import type { ReactNode } from "react";
import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";

type Props = {
  children: ReactNode;
  variant?: "index" | "detail" | "campus";
};

export function CareersShell({ children, variant = "index" }: Props) {
  const campus = variant === "campus";
  return (
    <div className={`esi-careers-page min-h-screen${campus ? " esi-careers-page--campus" : ""}`}>
      <header className="esi-careers-page__header">
        <div className="esi-careers-page__header-inner">
          <EsiHomeLink className="esi-careers-page__logo" aria-label="Esi home">
            <EsiLogo />
          </EsiHomeLink>
          {campus ? (
            <details className="esi-doud-campus-menu">
              <summary>Menu</summary>
              <nav className="esi-doud-campus-menu__panel" aria-label="Site">
                <Link href="/">Home</Link>
                <Link href="/pricing">Pricing</Link>
                <Link href="/joindoudcampus">Doud Campus</Link>
                <Link href="/login">Sign in</Link>
              </nav>
            </details>
          ) : (
            <nav className="esi-careers-page__nav" aria-label="Site">
              <Link href="/">Home</Link>
              <Link href="/beta-leads">Head Leads</Link>
              <Link href="/pricing">Pricing</Link>
              <Link href="/login">Sign in</Link>
            </nav>
          )}
          {campus ? (
            <div className="esi-doud-campus-header__actions">
              <Link href="/contact-sales" className="esi-doud-campus-hero__demo">
                Book a demo
              </Link>
              <Link href="/doud" className="esi-doud-campus-hero__download">
                Download
              </Link>
            </div>
          ) : null}
        </div>
      </header>
      {variant === "detail" ? (
        <div className="esi-careers-page__body esi-careers-page__body--detail">
          <aside className="esi-careers-page__sidebar" aria-label="Careers">
            <Link href="/careers" className="esi-careers-page__sidebar-link">
              Careers
            </Link>
          </aside>
          <main className="esi-careers-page__main">{children}</main>
        </div>
      ) : (
        <main className="esi-careers-page__main esi-careers-page__main--index">{children}</main>
      )}
    </div>
  );
}
