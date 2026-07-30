import { AdminGrowthConsole } from "@/components/admin/AdminGrowthConsole";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";
import type { ProgramHubPanelId } from "@/lib/beta/program-miniapps";

const PANELS = new Set<ProgramHubPanelId>([
  "overview",
  "miniapps",
  "leads",
  "payouts",
  "invites",
  "legal",
  "calendar",
  "access",
]);

type Props = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminGrowthPage({ searchParams }: Props) {
  const gate = await requireAdminPage("/admin/growth");
  if (!gate.ok) return gate.element;

  const console = getConsole("growth");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  const params = (await searchParams) ?? {};
  const panelRaw = params.panel;
  const panel = Array.isArray(panelRaw) ? panelRaw[0] : panelRaw;
  const initialPanel =
    panel && PANELS.has(panel as ProgramHubPanelId)
      ? (panel as ProgramHubPanelId)
      : "overview";

  return (
    <AdminGrowthConsole
      adminEmail={gate.adminEmail}
      isHost={gate.isHost}
      initialPanel={initialPanel}
    />
  );
}
