import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminBetaHub } from "@/components/admin/AdminBetaHub";
import { AdminDoudCampusPanel } from "@/components/admin/AdminDoudCampusPanel";
import "@/app/doud-campus.css";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminBetaPage() {
  const gate = await requireAdminPage("/admin/beta");
  if (!gate.ok) return gate.element;

  const console = getConsole("beta");
  const hasAccess =
    gate.capabilities.includes("issue_care") ||
    gate.capabilities.includes("beta_testers") ||
    gate.capabilities.includes("beta_program");
  if (!hasAccess) {
    const denied = denyIfMissingCapability(
      gate.capabilities,
      "issue_care",
      console.label,
    );
    if (denied) return denied;
  }

  return (
    <AdminConsoleShell
      console={console}
      adminEmail={gate.adminEmail}
      actions={
        <>
          <a href="/beta-hub" className="esi-admin__refresh">
            Tester Beta hub →
          </a>
          <a href="/admin/issues" className="esi-admin__refresh">
            All issues →
          </a>
        </>
      }
    >
      <AdminBetaHub adminEmail={gate.adminEmail} />
      <AdminDoudCampusPanel />
    </AdminConsoleShell>
  );
}
