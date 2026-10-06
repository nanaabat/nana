import { AdminTrustConsole } from "@/components/admin/AdminTrustConsole";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";
import { loadTrustSnapshot } from "@/lib/db/trust-program";

type Props = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminTrustPage({ searchParams }: Props) {
  const gate = await requireAdminPage("/admin/trust");
  if (!gate.ok) return gate.element;

  const consoleDef = getConsole("trust");
  const denied = denyIfMissingCapability(gate.capabilities, consoleDef.capability, consoleDef.label);
  if (denied) return denied;

  const params = (await searchParams) ?? {};
  const sectionRaw = params.section;
  const initialSection = Array.isArray(sectionRaw) ? sectionRaw[0] : sectionRaw;
  const initial = await loadTrustSnapshot();

  return (
    <AdminTrustConsole adminEmail={gate.adminEmail} initial={initial} initialSection={initialSection} />
  );
}
