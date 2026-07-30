import { AdminFeatureRingsConsole } from "@/components/admin/AdminFeatureRingsConsole";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminProductsPage() {
  const gate = await requireAdminPage("/admin/products");
  if (!gate.ok) return gate.element;

  const console = getConsole("products");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  return <AdminFeatureRingsConsole adminEmail={gate.adminEmail} />;
}
