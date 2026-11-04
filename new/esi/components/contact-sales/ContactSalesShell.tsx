import type { ReactNode } from "react";
import Link from "next/link";
import { MarketingHeaderLogo } from "@/components/brand/MarketingHeaderLogo";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";

type Props = {
  children: ReactNode;
};

export function ContactSalesShell({ children }: Props) {
  return (
    <div className="esi-enterprise-page esi-contact-sales-page min-h-screen">
      <header className="esi-enterprise-page__header">
        <div className="esi-enterprise-page__header-inner">
          <MarketingHeaderLogo />
          <nav className="esi-enterprise-page__nav" aria-label="Site">
            <Link href="/">Home</Link>
            <Link href="/login">Sign in</Link>
          </nav>
        </div>
      </header>
      <main className="esi-enterprise-page__main esi-contact-sales-page__main">{children}</main>
      <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
    </div>
  );
}
