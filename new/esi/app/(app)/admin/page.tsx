import { AdminOsHome } from "@/components/admin/AdminOsHome";
import { redirectPathForLegacyTab } from "@/lib/admin/consoles";
import { requireAdminPage } from "@/lib/admin/require-admin-page";
import { redirect } from "next/navigation";

type AdminPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const params = (await searchParams) ?? {};
  const tabRaw = params.tab;
  const tab = Array.isArray(tabRaw) ? tabRaw[0] : tabRaw;
  const panelRaw = params.panel;
  const panel = Array.isArray(panelRaw) ? panelRaw[0] : panelRaw;

  const legacy = redirectPathForLegacyTab(tab, panel);
  if (legacy) {
    redirect(legacy);
  }

  const gate = await requireAdminPage("/admin");
  if (!gate.ok) return gate.element;

  return <AdminOsHome adminEmail={gate.adminEmail} capabilities={gate.capabilities} />;
}
