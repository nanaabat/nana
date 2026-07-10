import type { ReactNode } from "react";
import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import "@/app/finance.css";

type Props = {
  children: ReactNode;
  adminEmail?: string;
};

export function FinanceShell({ children, adminEmail }: Props) {
  return (
    <div className="esi-finance-shell">
      <header className="esi-finance-shell__header">
        <div className="esi-finance-shell__header-inner">
          <div className="esi-finance-shell__brand">
            <EsiHomeLink className="esi-finance-shell__logo" aria-label="Esi home">
              <EsiLogo />
            </EsiHomeLink>
            <div className="esi-finance-shell__titles">
              <p className="esi-finance-shell__eyebrow">Company ops</p>
              <p className="esi-finance-shell__name">Finance</p>
            </div>
          </div>
          <nav className="esi-finance-shell__nav" aria-label="Finance">
            <Link href="/finance" aria-current="page">
              Ledger
            </Link>
            <Link href="/admin?tab=beta_program&panel=payouts">Payouts</Link>
            <Link href="/admin">Admin</Link>
            <Link href="/studio">Studio</Link>
            {adminEmail ? (
              <span className="esi-finance-shell__whoami" title={adminEmail}>
                {adminEmail}
              </span>
            ) : null}
          </nav>
        </div>
      </header>
      <main className="esi-finance-shell__main">{children}</main>
    </div>
  );
}
