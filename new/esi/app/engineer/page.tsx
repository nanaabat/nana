import "@/app/admin-analytics.css";
import { CareersShell } from "@/components/careers/CareersShell";
import { TempEngineerPortalClient } from "@/components/legal/TempEngineerPortalClient";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getLatestTempEngineerByEmail,
  isTempEngineerAccessLive,
} from "@/lib/db/temporary-engineer-access";
import { TEMP_ENGINEER_AGREEMENT } from "@/lib/legal/beta-program-agreements";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { titleForServingHost } from "@/lib/seo/doud-document-title";

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host");
  return {
    title: titleForServingHost(host, "Temporary engineer access · Esi"),
    description: "Portal for temporary engineers after agreement signature.",
    robots: { index: false, follow: false },
  };
}

export default async function TempEngineerPortalPage() {
  const user = await getCurrentUser();
  if (!user?.email) {
    redirect("/login?next=/engineer");
  }

  const email = user.email.trim().toLowerCase();
  const row = await getLatestTempEngineerByEmail(email);

  if (!row) {
    return (
      <CareersShell>
        <div className="esi-admin" style={{ padding: "2rem 0" }}>
          <section className="esi-admin__panel">
            <h1 className="esi-admin__panel-title">No temporary engineer invite</h1>
            <p className="esi-admin__panel-note">
              Signed in as <strong>{email}</strong>. This portal is only for people an Esi admin
              invited for temporary engineer access. It is not Admin OS.
            </p>
            <p className="esi-admin__panel-note">
              If you received a sign link, open it from email, or ask the admin to resend the invite.
            </p>
          </section>
        </div>
      </CareersShell>
    );
  }

  if (row.status === "terminated") {
    return (
      <CareersShell>
        <div className="esi-admin" style={{ padding: "2rem 0" }}>
          <section className="esi-admin__panel">
            <h1 className="esi-admin__panel-title">Access terminated</h1>
            <p className="esi-admin__panel-note">
              Signed in as <strong>{email}</strong>. Your temporary engineer access has been
              terminated
              {row.terminated_at
                ? ` (${new Date(row.terminated_at).toLocaleDateString("en-US")})`
                : ""}
              . Contract, OOO models, GitHub, and document access should be revoked. NDA and IP
              terms still apply. This is not Admin OS.
            </p>
            {row.terminate_reason ? (
              <p className="esi-admin__panel-note">Reason: {row.terminate_reason}</p>
            ) : null}
          </section>
        </div>
      </CareersShell>
    );
  }

  const live = isTempEngineerAccessLive(row);

  return (
    <CareersShell>
      <TempEngineerPortalClient
        email={email}
        name={row.name}
        status={row.status}
        live={live}
        signedAt={row.agreement_signed_at}
        accessEndAt={row.access_end_at}
        systemsInScope={row.systems_in_scope}
        scopeNotes={row.scope_notes}
        githubUsername={row.github_username}
        githubProvisioned={Boolean(row.github_provisioned_at)}
        docsAccessGranted={Boolean(row.docs_access_granted_at)}
        oooModelsGranted={Boolean(row.ooo_models_granted_at)}
        agreementHref={TEMP_ENGINEER_AGREEMENT.href}
        signToken={row.status === "invited" ? row.agreement_sign_token : null}
      />
    </CareersShell>
  );
}
