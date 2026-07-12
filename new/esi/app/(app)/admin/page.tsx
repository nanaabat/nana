import Link from "next/link";
import { redirect } from "next/navigation";
import { env } from "@/config/env";
import { getAdminUserOrNull, isOgAdminEmail } from "@/lib/auth/require-admin";
import { resolveAdminCapabilities } from "@/lib/auth/require-capability";
import { getCurrentUser } from "@/lib/auth/session";
import { AdminHub } from "@/components/admin/AdminHub";
import { isSchedulerHost } from "@/lib/beta/host-calendar";

function configuredAdminCount(): number {
  const raw = env.ESI_ADMIN_EMAILS?.trim();
  if (!raw) return 0;
  return raw.split(",").map((e) => e.trim()).filter(Boolean).length;
}

type AdminPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const params = (await searchParams) ?? {};
  const tabRaw = params.tab;
  const tab = Array.isArray(tabRaw) ? tabRaw[0] : tabRaw;
  if (tab === "finance") {
    redirect("/q8n4x2");
  }

  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin");
  }

  const admin = await getAdminUserOrNull();
  if (!admin) {
    const adminCount = configuredAdminCount();
    return (
      <div className="esi-admin">
        <div className="esi-admin__error" role="alert">
          <p className="esi-admin__panel-title">Admin access required</p>
          <p className="esi-admin__lede">
            Signed in as <strong>{user.email}</strong>, but that email is not on the admin team
            {adminCount > 0
              ? ` (${adminCount} OG email${adminCount === 1 ? "" : "s"} in ESI_ADMIN_EMAILS)`
              : " (none configured)"}
            .
          </p>
          <ul className="esi-admin__security-list">
            <li>
              Add <strong>{user.email}</strong> to <code>ESI_ADMIN_EMAILS</code> in{" "}
              <code>.env.local</code>, or ask an OG admin to add you under Team access
            </li>
            <li>
              Restart <code>npm run dev</code> after changing env vars
            </li>
            <li>
              Use <strong>http://localhost:3000</strong> only not <code>127.0.0.1</code> (cookies
              differ)
            </li>
          </ul>
          <p className="mt-4">
            <Link href="/studio" className="esi-admin__refresh">
              ← Back to studio
            </Link>
          </p>
        </div>
      </div>
    );
  }

  const capabilities = await resolveAdminCapabilities(admin.email ?? "");

  return (
    <AdminHub
      adminEmail={admin.email ?? "admin"}
      isOgAdmin={isOgAdminEmail(admin.email)}
      isHost={isSchedulerHost(admin.email)}
      capabilities={capabilities}
    />
  );
}
