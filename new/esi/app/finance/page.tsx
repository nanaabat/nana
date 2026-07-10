import "@/app/admin-analytics.css";
import { CareersShell } from "@/components/careers/CareersShell";
import { CompanyFinanceClient } from "@/components/finance/CompanyFinanceClient";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { getCurrentUser } from "@/lib/auth/session";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Finance · Esi",
  description: "Company expenses, burn, runway, and fundraising milestones.",
  robots: { index: false, follow: false },
};

export default async function FinancePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/finance");
  }

  const admin = await getAdminUserOrNull();
  if (!admin) {
    return (
      <CareersShell>
        <div className="esi-admin" style={{ padding: "2rem 0" }}>
          <section className="esi-admin__panel">
            <h1 className="esi-admin__panel-title">Restricted</h1>
            <p className="esi-admin__panel-note">
              Company finance is only for team admins. Signed in as{" "}
              <strong>{user.email}</strong>.
            </p>
          </section>
        </div>
      </CareersShell>
    );
  }

  return (
    <CareersShell>
      <div className="esi-admin" style={{ padding: "1rem 0 3rem" }}>
        <CompanyFinanceClient adminEmail={admin.email ?? "admin"} />
      </div>
    </CareersShell>
  );
}
