import { AdminStudioConsole } from "@/components/admin/AdminStudioConsole";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminStudioPage() {
  const gate = await requireAdminPage("/admin/studio");
  if (!gate.ok) return gate.element;

  const console = getConsole("studio");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  return (
    <AdminStudioConsole
      adminEmail={gate.adminEmail}
      capabilities={gate.capabilities}
    />
  );
}
