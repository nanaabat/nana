import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminPeopleOps } from "@/components/admin/AdminPeopleOps";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminPeoplePage() {
  const gate = await requireAdminPage("/admin/people");
  if (!gate.ok) return gate.element;

  const console = getConsole("people");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  return (
    <AdminConsoleShell console={console} adminEmail={gate.adminEmail}>
      <AdminPeopleOps adminEmail={gate.adminEmail} />
    </AdminConsoleShell>
  );
}
