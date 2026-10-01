import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminDoudCampusPanel } from "@/components/admin/AdminDoudCampusPanel";
import { AdminDoudCampusUsage } from "@/components/admin/AdminDoudCampusUsage";
import "@/app/doud-campus.css";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";
import { fetchDoudCampusUsage } from "@/lib/db/doud-campus-usage";

export default async function AdminDoudCampusPage() {
  const gate = await requireAdminPage("/admin/doud-campus");
  if (!gate.ok) return gate.element;

  const consoleDef = getConsole("doud_campus");
  const denied = denyIfMissingCapability(
    gate.capabilities,
    consoleDef.capability,
    consoleDef.label,
  );
  if (denied) return denied;

  const data = await fetchDoudCampusUsage();

  return (
    <AdminConsoleShell console={consoleDef} adminEmail={gate.adminEmail}>
      <AdminDoudCampusPanel />
      <AdminDoudCampusUsage data={data} showExperienceLink />
    </AdminConsoleShell>
  );
}
