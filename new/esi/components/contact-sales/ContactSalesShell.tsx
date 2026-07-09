import type { ReactNode } from "react";
import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";

type Props = {
  children: ReactNode;
};

export function ContactSalesShell({ children }: Props) {
  return (
    <div className="esi-enterprise-page esi-contact-sales-page min-h-screen">
      <header className="esi-enterprise-page__header">
        <div className="esi-enterprise-page__header-inner">
          <EsiHomeLink className="esi-enterprise-page__logo" aria-label="Esi home">
            <EsiLogo />
          </EsiHomeLink>
          <nav className="esi-enterprise-page__nav" aria-label="Site">
            <Link href="/">Home</Link>
            <Link href="/enterprise">Enterprise</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/login">Sign in</Link>
          </nav>
        </div>
      </header>
      <main className="esi-enterprise-page__main esi-contact-sales-page__main">{children}</main>
    </div>
  );
}
