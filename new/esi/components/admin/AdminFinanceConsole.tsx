"use client";

import Link from "next/link";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminFinanceBooks } from "@/components/admin/AdminFinanceBooks";
import { AdminFinanceSummary } from "@/components/admin/AdminFinanceSummary";
import { getConsole } from "@/lib/admin/consoles";
import { OPS_LEDGER_PATH } from "@/lib/finance/ops-ledger-path";

export function AdminFinanceConsole({
  adminEmail,
}: {
  adminEmail: string;
}) {
  const console = getConsole("finance");
  return (
    <AdminConsoleShell
      console={console}
      adminEmail={adminEmail}
      actions={
        <>
          <Link href="/admin/people" className="esi-admin__refresh">
            People →
          </Link>
          <Link href={OPS_LEDGER_PATH} className="esi-admin__refresh">
            Open ledger →
          </Link>
        </>
      }
    >
      <div style={{ padding: "0 1.25rem 1.5rem" }}>
        <AdminFinanceSummary adminEmail={adminEmail} />
        <AdminFinanceBooks />
        <div className="esi-admin__panel" style={{ padding: "1.1rem", marginTop: "1rem" }}>
          <p className="esi-admin__panel-title">Company ledger</p>
          <p className="esi-admin__lede">
            Full expenses, revenue, fundraising, and receipts live on the opaque ledger. The books
            above post from those rows and from People.
          </p>
          <Link href={OPS_LEDGER_PATH} className="esi-admin__refresh">
            Open {OPS_LEDGER_PATH} →
          </Link>
        </div>
      </div>
    </AdminConsoleShell>
  );
}
