import { OpsLedgerShell } from "@/components/finance/OpsLedgerShell";
import { OpsLedgerClient } from "@/components/finance/OpsLedgerClient";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { adminHasCapability } from "@/lib/auth/require-capability";
import { getCurrentUser } from "@/lib/auth/session";
import { OPS_LEDGER_PATH } from "@/lib/finance/ops-ledger-path";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { titleForServingHost } from "@/lib/seo/doud-document-title";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  return {
    title: titleForServingHost(host, "Ledger · Esi"),
    description: "Company expenses, burn, runway, and fundraising milestones.",
    robots: { index: false, follow: false },
  };
}

export default async function OpsLedgerPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${OPS_LEDGER_PATH}`);
  }

  const admin = await getAdminUserOrNull();
  if (!admin?.email) {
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

  const allowed = await adminHasCapability(admin.email, "company_finance");
  if (!allowed) {
    return (
      <OpsLedgerShell adminEmail={admin.email}>
        <header className="esi-ops-ledger__hero">
          <p className="esi-ops-ledger__eyebrow">Capability required</p>
          <h1 className="esi-ops-ledger__title">Company ledger</h1>
          <p className="esi-ops-ledger__lede">
            Your admin account is missing <strong>company_finance</strong>. Ask an OG admin to grant
            it under Team access.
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
