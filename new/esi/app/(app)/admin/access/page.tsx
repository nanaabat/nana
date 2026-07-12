import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminTeamMembers } from "@/components/admin/AdminTeamMembers";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminAccessPage() {
  const gate = await requireAdminPage("/admin/access");
  if (!gate.ok) return gate.element;

  const console = getConsole("access");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  return (
    <AdminConsoleShell console={console} adminEmail={gate.adminEmail}>
      <AdminTeamMembers adminEmail={gate.adminEmail} isOgAdmin={gate.isOgAdmin} />
    </AdminConsoleShell>
  );
}
