import { AdminOpsConsole } from "@/components/admin/AdminOpsConsole";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

type Props = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminOpsPage({ searchParams }: Props) {
  const gate = await requireAdminPage("/admin/ops");
  if (!gate.ok) return gate.element;

  const console = getConsole("ops");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  const params = (await searchParams) ?? {};
  const sectionRaw = params.section;
  const section = Array.isArray(sectionRaw) ? sectionRaw[0] : sectionRaw;
  const initialSection =
    section === "chat"
      ? "chat"
      : section === "testing" || section === "testing_station"
        ? "testing"
        : section === "todos" || section === "todo"
          ? "todos"
          : "meetings";

  return <AdminOpsConsole adminEmail={gate.adminEmail} initialSection={initialSection} />;
}
