import { OpsLedgerShell } from "@/components/finance/OpsLedgerShell";
import { OpsLedgerClient } from "@/components/finance/OpsLedgerClient";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { getCurrentUser } from "@/lib/auth/session";
import { OPS_LEDGER_PATH } from "@/lib/finance/ops-ledger-path";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Ledger · Esi",
  description: "Company expenses, burn, runway, and fundraising milestones.",
  robots: { index: false, follow: false },
};

export default async function OpsLedgerPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${OPS_LEDGER_PATH}`);
  }

  const admin = await getAdminUserOrNull();
  if (!admin) {
    return (
      <OpsLedgerShell adminEmail={user.email ?? undefined}>
        <header className="esi-ops-ledger__hero">
          <p className="esi-ops-ledger__eyebrow">Restricted</p>
          <h1 className="esi-ops-ledger__title">Company ledger</h1>
          <p className="esi-ops-ledger__lede">
            This surface is only for team admins. Signed in as <strong>{user.email}</strong>.
          </p>
        </header>
      </OpsLedgerShell>
    );
  }

  return (
    <OpsLedgerShell adminEmail={admin.email ?? "admin"}>
      <OpsLedgerClient adminEmail={admin.email ?? "admin"} />
    </OpsLedgerShell>
  );
}
