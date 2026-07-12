import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminIssueCare } from "@/components/admin/AdminIssueCare";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminIssuesPage() {
  const gate = await requireAdminPage("/admin/issues");
  if (!gate.ok) return gate.element;

  const console = getConsole("issues");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  return (
    <AdminConsoleShell console={console} adminEmail={gate.adminEmail}>
      <AdminIssueCare adminEmail={gate.adminEmail} />
    </AdminConsoleShell>
  );
}
