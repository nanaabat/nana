import "@/app/admin-analytics.css";
import { CareersShell } from "@/components/careers/CareersShell";
import { HeadLeadPortalClient } from "@/components/beta/HeadLeadPortalClient";
import { getCurrentUser } from "@/lib/auth/session";
import { canAccessMiniapp } from "@/lib/db/program-miniapp-access";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { titleForServingHost } from "@/lib/seo/doud-document-title";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  return {
    title: titleForServingHost(host, "Head Lead portal · Esi"),
    description: "Restricted portal for July Head Beta Leads.",
    robots: { index: false, follow: false },
  };
}

export default async function HeadLeadPortalPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/lead");
  }

  const access = await canAccessMiniapp("lead-portal", user.email);
  if (!access.allowed) {
    return (
      <CareersShell>
        <div className="esi-admin" style={{ padding: "2rem 0" }}>
          <section className="esi-admin__panel">
            <h1 className="esi-admin__panel-title">Restricted</h1>
            <p className="esi-admin__panel-note">
              The Head Lead portal is only for contracted July Head Leads (or emails an admin
              has granted). Signed in as <strong>{user.email}</strong>.
            </p>
          </section>
        </div>
      </CareersShell>
    );
  }

  return (
    <CareersShell>
      <div className="esi-admin" style={{ padding: "1rem 0 3rem" }}>
        <HeadLeadPortalClient email={user.email!} />
      </div>
    </CareersShell>
  );
}
