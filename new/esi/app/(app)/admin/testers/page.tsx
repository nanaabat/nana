import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { AdminBetaTesters } from "@/components/admin/AdminBetaTesters";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminTestersPage() {
  const gate = await requireAdminPage("/admin/testers");
  if (!gate.ok) return gate.element;

  const console = getConsole("testers");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  return (
    <AdminConsoleShell console={console} adminEmail={gate.adminEmail}>
      <AdminBetaTesters adminEmail={gate.adminEmail} />
    </AdminConsoleShell>
  );
}
