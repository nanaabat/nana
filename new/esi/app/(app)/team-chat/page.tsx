import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminTeamChat } from "@/components/admin/AdminTeamChat";
import { getAdminUserOrNull } from "@/lib/auth/require-admin";
import { getCurrentUser } from "@/lib/auth/session";
import "@/app/admin-analytics.css";

export default async function TeamChatPage() {
  const user = await getCurrentUser();
  if (!user?.email) {
    redirect("/login?next=/team-chat");
  }

  const admin = await getAdminUserOrNull();
  if (!admin) {
    return (
      <div className="esi-admin">
        <div className="esi-admin__error" role="alert">
          <p className="esi-admin__panel-title">Team chat is for admins only</p>
          <p className="esi-admin__lede">
            Signed in as <strong>{user.email}</strong>. Ask an OG admin to add you under{" "}
            <Link href="/admin">Admin → Team access</Link>, or add your email to{" "}
            <code>ESI_ADMIN_EMAILS</code>.
          </p>
          <p className="mt-4">
            <Link href="/beta-lounge" className="esi-admin__refresh">
              ← Back to Beta Lounge
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="esi-admin esi-admin--team-chat-page">
      <header className="esi-admin__hero esi-admin__hero--compact">
        <div className="esi-admin__hero-row">
          <div>
            <p className="esi-admin__eyebrow">Team · Internal</p>
            <h1 className="esi-admin__title">Team chat</h1>
            <p className="esi-admin__lede">
              Slack-style channels for admins — not visible to beta engineers in Beta Lounge.
            </p>
          </div>
          <span className="esi-admin__whoami" title={admin.email ?? undefined}>
            <span className="esi-admin__whoami-dot" aria-hidden />
            {admin.email}
          </span>
        </div>
      </header>
      <AdminTeamChat adminEmail={admin.email ?? "admin"} />
    </div>
  );
}
