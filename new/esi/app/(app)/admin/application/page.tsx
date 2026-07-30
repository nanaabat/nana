import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { env } from "@/config/env";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { getCurrentUser } from "@/lib/auth/session";
import { AdminApplicationsInbox } from "@/components/admin/AdminApplicationsInbox";

function configuredAdminCount(): number {
  const raw = env.ESI_ADMIN_EMAILS?.trim();
  if (!raw) return 0;
  return raw.split(",").map((e) => e.trim()).filter(Boolean).length;
}

export default async function AdminApplicationPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin/application");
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
          <p className="mt-4">
            <Link href="/studio" className="esi-admin__refresh">
              ← Back to studio
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <Suspense fallback={<p className="esi-admin__lede">Loading applications…</p>}>
      <AdminApplicationsInbox adminEmail={admin.email ?? "admin"} />
    </Suspense>
  );
}
