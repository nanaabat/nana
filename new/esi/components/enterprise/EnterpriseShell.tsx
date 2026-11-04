import type { ReactNode } from "react";
import Link from "next/link";
import { MarketingHeaderLogo } from "@/components/brand/MarketingHeaderLogo";

type Props = {
  children: ReactNode;
};

export function EnterpriseShell({ children }: Props) {
  return (
    <div className="esi-enterprise-page min-h-screen">
      <header className="esi-enterprise-page__header">
        <div className="esi-enterprise-page__header-inner">
          <MarketingHeaderLogo />
          <nav className="esi-enterprise-page__nav" aria-label="Site">
            <Link href="/">Home</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/careers">Careers</Link>
            <Link href="/login">Sign in</Link>
          </nav>
        </div>
      </header>
      <main className="esi-enterprise-page__main">{children}</main>
    </div>
  );
}
