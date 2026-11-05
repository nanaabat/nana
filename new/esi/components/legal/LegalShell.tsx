import type { ReactNode } from "react";
import Link from "next/link";
import { MarketingHeaderLogo } from "@/components/brand/MarketingHeaderLogo";
import { LegalSidebar } from "@/components/legal/LegalSidebar";
import { EsiSiteFooter } from "@/components/site/EsiSiteFooter";

type Props = {
  children: ReactNode;
};

export function LegalShell({ children }: Props) {
  return (
    <div className="esi-careers-page min-h-screen">
      <header className="esi-careers-page__header">
        <div className="esi-careers-page__header-inner">
          <MarketingHeaderLogo />
          <nav className="esi-careers-page__nav" aria-label="Site">
            <Link href="/">Home</Link>
            <Link href="/login">Sign in</Link>
          </nav>
        </div>
      </header>
      <div className="esi-careers-page__body esi-careers-page__body--detail">
        <LegalSidebar />
        <main className="esi-careers-page__main">{children}</main>
      </div>
      <EsiSiteFooter className="esi-landing__site-footer" variant="landing" />
    </div>
  );
}
