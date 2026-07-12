import { AdminPerformanceConsole } from "@/components/admin/AdminPerformanceConsole";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

type Props = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminPerformancePage({ searchParams }: Props) {
  const gate = await requireAdminPage("/admin/performance");
  if (!gate.ok) return gate.element;

  const console = getConsole("performance");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  // searchParams reserved for client panel sync
  await searchParams;

  return <AdminPerformanceConsole adminEmail={gate.adminEmail} />;
}
