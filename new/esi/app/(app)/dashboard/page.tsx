import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { adminHasCapability } from "@/lib/auth/require-capability";
import { PortfolioDashboard } from "@/components/dashboard/PortfolioDashboard";
import "../../dashboard.css";
import "@/app/signup-chronicle.css";

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");

  const admin = await getAdminUserOrNull();
  const showCompanyFinance = Boolean(
    admin?.email && (await adminHasCapability(admin.email, "company_finance"))
  );

  return (
    <PortfolioDashboard
      signedIn
      showCompanyFinance={showCompanyFinance}
      adminEmail={admin?.email ?? undefined}
    />
  );
}
