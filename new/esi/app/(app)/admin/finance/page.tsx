import { AdminFinanceConsole } from "@/components/admin/AdminFinanceConsole";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminFinancePage() {
  const gate = await requireAdminPage("/admin/finance");
  if (!gate.ok) return gate.element;

  const console = getConsole("finance");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  return <AdminFinanceConsole adminEmail={gate.adminEmail} capabilities={gate.capabilities} />;
}
