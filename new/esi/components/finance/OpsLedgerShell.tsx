import type { ReactNode } from "react";
import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { HostMarkSwitch } from "@/components/brand/MarketingHeaderLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { OPS_LEDGER_PATH } from "@/lib/finance/ops-ledger-path";
import "@/app/ops-ledger.css";

type Props = {
  children: ReactNode;
  adminEmail?: string;
};

/** Careers-surface shell for the internal ops ledger. */
export function OpsLedgerShell({ children, adminEmail }: Props) {
  return (
    <div className="esi-workspace esi-careers-page esi-ops-ledger min-h-screen">
      <header className="esi-careers-page__header">
        <div className="esi-careers-page__header-inner">
          <EsiHomeLink className="esi-careers-page__logo" aria-label="Home">
            <HostMarkSwitch esi={<EsiLogo />} />
          </EsiHomeLink>
          <nav className="esi-careers-page__nav" aria-label="Ops">
            <Link href={OPS_LEDGER_PATH} aria-current="page">
              Ledger
            </Link>
            <Link href="/admin">Admin</Link>
            <Link href="/studio">Studio</Link>
            {adminEmail ? (
              <span className="esi-ops-ledger__whoami" title={adminEmail}>
                {adminEmail}
              </span>
            ) : (
              <Link href="/login">Sign in</Link>
            )}
          </nav>
        </div>
      </header>
      <main className="esi-careers-page__main esi-careers-page__main--index">{children}</main>
    </div>
  );
}
