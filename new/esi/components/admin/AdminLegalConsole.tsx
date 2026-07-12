"use client";

import Link from "next/link";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminBetaLegal } from "@/components/admin/AdminBetaLegal";
import { getConsole } from "@/lib/admin/consoles";

export function AdminLegalConsole({ adminEmail }: { adminEmail: string }) {
  const console = getConsole("legal");
  return (
    <AdminConsoleShell
      console={console}
      adminEmail={adminEmail}
      actions={
        <>
          <Link href="/legal" className="esi-admin__refresh" target="_blank" rel="noreferrer">
            Public legal hub →
          </Link>
          <Link href="/admin/growth?panel=legal" className="esi-admin__refresh">
            Growth legal panel →
          </Link>
        </>
      }
    >
      <div style={{ padding: "0 1.25rem 2rem" }}>
        <AdminBetaLegal adminEmail={adminEmail} />
      </div>
    </AdminConsoleShell>
  );
}
