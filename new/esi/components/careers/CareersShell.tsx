import type { ReactNode } from "react";
import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";

type Props = {
  children: ReactNode;
  variant?: "index" | "detail";
  /** YC reviewer and similar pages: skip Sign in in the careers header. */
  hideSignIn?: boolean;
};

export function CareersShell({ children, variant = "index", hideSignIn = false }: Props) {
  return (
    <div className="esi-careers-page min-h-screen">
      <header className="esi-careers-page__header">
        <div className="esi-careers-page__header-inner">
          <EsiHomeLink className="esi-careers-page__logo" aria-label="Esi home" surface="marketing">
            <EsiLogo />
          </EsiHomeLink>
          <nav className="esi-careers-page__nav" aria-label="Site">
            <Link href="/">Home</Link>
            <Link href="/beta-leads">Head Leads</Link>
            <Link href="/pricing">Pricing</Link>
            {hideSignIn ? null : (
              <Link href="/login">Sign in</Link>
            )}
          </nav>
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
