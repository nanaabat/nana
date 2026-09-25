import { AdminDoudAiConsole } from "@/components/admin/AdminDoudAiConsole";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminAiPage() {
  const gate = await requireAdminPage("/admin/ai");
  if (!gate.ok) return gate.element;

  const consoleDef = getConsole("ai");
  const denied = denyIfMissingCapability(
    gate.capabilities,
    consoleDef.capability,
    consoleDef.label,
  );
  if (denied) return denied;

  return <AdminDoudAiConsole adminEmail={gate.adminEmail} />;
}
