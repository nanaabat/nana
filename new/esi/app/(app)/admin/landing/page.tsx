import { AdminLandingConsole } from "@/components/admin/AdminLandingConsole";
import { denyIfMissingCapability, requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";

type Props = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminLandingPage({ searchParams }: Props) {
  const gate = await requireAdminPage("/admin/landing");
  if (!gate.ok) return gate.element;

  const console = getConsole("landing");
  // Landing is reachable with any of analytics / publish caps; gate on landing_analytics as primary.
  const hasAny =
    gate.capabilities.includes("landing_analytics") ||
    gate.capabilities.includes("changelog_publish") ||
    gate.capabilities.includes("team_blog_publish");
  if (!hasAny) {
    const denied = denyIfMissingCapability(
      gate.capabilities,
      "landing_analytics",
      console.label,
    );
    if (denied) return denied;
  }

  const params = (await searchParams) ?? {};
  const sectionRaw = params.section;
  const section = Array.isArray(sectionRaw) ? sectionRaw[0] : sectionRaw;
  const initialSection =
    section === "changelog" || section === "team_news" ? section : "analytics";

  return (
    <AdminLandingConsole
      adminEmail={gate.adminEmail}
      capabilities={gate.capabilities}
      initialSection={initialSection}
    />
  );
}
