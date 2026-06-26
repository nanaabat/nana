import Link from "next/link";
import { redirect } from "next/navigation";
import { env } from "@/config/env";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { getCurrentUser } from "@/lib/auth/session";
import { AdminHub } from "@/components/admin/AdminHub";

function configuredAdminCount(): number {
  const raw = env.ESI_ADMIN_EMAILS?.trim();
  if (!raw) return 0;
  return raw.split(",").map((e) => e.trim()).filter(Boolean).length;
}

export default async function AdminPage() {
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
            Signed in as <strong>{user.email}</strong>, but that email is not in{" "}
            <code>ESI_ADMIN_EMAILS</code>
            {adminCount > 0 ? ` (${adminCount} admin email${adminCount === 1 ? "" : "s"} configured)` : " (none configured)"}.
          </p>
          <ul className="esi-admin__security-list">
            <li>
              Add <strong>{user.email}</strong> to <code>ESI_ADMIN_EMAILS</code> in{" "}
              <code>.env.local</code>
            </li>
            <li>Restart <code>npm run dev</code> after changing env vars</li>
            <li>
              Use <strong>http://localhost:3000</strong> only — not <code>127.0.0.1</code> (cookies
              differ)
            </li>
            <li>Sign in with the same Google/email account you added to the admin list</li>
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

  return <AdminHub adminEmail={admin.email ?? "admin"} />;
}
