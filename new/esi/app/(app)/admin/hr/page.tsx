import { AdminShellStub } from "@/components/admin/AdminShellStub";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

export default async function AdminHrPage() {
  const gate = await requireAdminPage("/admin/hr");
  if (!gate.ok) return gate.element;

  const console = getConsole("hr");
  const denied = denyIfMissingCapability(gate.capabilities, console.capability, console.label);
  if (denied) return denied;

  return (
    <AdminShellStub
      consoleId="hr"
      adminEmail={gate.adminEmail}
      title="HR — hire pipeline"
      body="Careers ATS lives in the Applications inbox careers lane today. Mark hired creates a People record. Full HR console (scorecards, offer packs) comes next."
      links={[
        { href: "/admin/application?lane=careers", label: "Careers inbox →" },
        { href: "/admin/people", label: "People directory →" },
        { href: "/careers", label: "Public careers →" },
      ]}
    />
  );
}
