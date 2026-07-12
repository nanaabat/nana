import { AdminRdConsole } from "@/components/admin/AdminRdConsole";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminRdPage() {
  const gate = await requireAdminPage("/admin/rd");
  if (!gate.ok) return gate.element;

  const console = getConsole("rd");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  return <AdminRdConsole adminEmail={gate.adminEmail} />;
}
