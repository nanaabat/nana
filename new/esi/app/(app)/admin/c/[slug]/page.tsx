import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminConsoleShell } from "@/components/admin/AdminConsoleShell";
import { requireAdminPage } from "@/lib/admin/require-admin-page";
import { getConsole } from "@/lib/admin/consoles";
import { getCustomConsoleBySlug } from "@/lib/db/admin-studio";

type Props = {
  params: Promise<{ slug: string }>;
};

export default async function AdminCustomConsolePage({ params }: Props) {
  const gate = await requireAdminPage("/admin");
  if (!gate.ok) return gate.element;

  const { slug: raw } = await params;
  const slug = decodeURIComponent(raw || "").trim().toLowerCase();
  if (!slug) notFound();

  const custom = await getCustomConsoleBySlug(slug);
  if (!custom) notFound();

  const studio = getConsole("studio");
  const consoleDef = {
    ...studio,
    id: "studio" as const,
    path: `/admin/c/${custom.slug}`,
    label: custom.label,
    blurb: custom.blurb || "Custom console",
    status: "shell" as const,
    accent: custom.accent ?? studio.accent,
  };

  return (
    <AdminConsoleShell console={consoleDef} adminEmail={gate.adminEmail}>
      <div className="esi-admin__panel" style={{ margin: "0 1.25rem 2rem", padding: "1.25rem" }}>
        <p className="esi-admin__panel-note">Custom · designed in Studio</p>
        {custom.body_md.trim() ? (
          <pre
            style={{
              margin: "0.75rem 0 0",
              whiteSpace: "pre-wrap",
              fontFamily: "inherit",
              fontSize: 14,
              lineHeight: 1.55,
              opacity: 0.92,
            }}
          >
            {custom.body_md}
          </pre>
        ) : (
          <p className="esi-admin__lede">
            This console is a shell. Edit its body in{" "}
            <Link href="/admin/studio">Studio</Link>.
          </p>
        )}
        <div style={{ marginTop: 16 }}>
          <Link href="/admin/studio" className="esi-admin__refresh">
            Edit in Studio →
          </Link>
        </div>
      </div>
    </AdminConsoleShell>
  );
}
