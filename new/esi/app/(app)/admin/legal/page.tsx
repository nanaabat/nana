import { AdminLegalConsole } from "@/components/admin/AdminLegalConsole";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminLegalPage() {
  const gate = await requireAdminPage("/admin/legal");
  if (!gate.ok) return gate.element;

  const console = getConsole("legal");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  return <AdminLegalConsole adminEmail={gate.adminEmail} />;
}
