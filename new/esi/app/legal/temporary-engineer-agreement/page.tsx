import type { Metadata } from "next";
import Link from "next/link";
import { TempEngineerAgreementBody } from "@/components/legal/TempEngineerAgreementBody";
import { TempEngineerSignClient } from "@/components/legal/TempEngineerSignClient";
import { InviteOnlyLegalGate } from "@/components/legal/InviteOnlyLegalGate";
import { getCurrentUser } from "@/lib/auth/session";
import { getOpenTempEngineerByEmail } from "@/lib/db/temporary-engineer-access";
import { canViewInviteOnlyAgreement } from "@/lib/legal/can-view-invite-agreement";
import { TEMP_ENGINEER_AGREEMENT } from "@/lib/legal/beta-program-agreements";

export const metadata: Metadata = {
  title: `${TEMP_ENGINEER_AGREEMENT.title} | Doud`,
  description: TEMP_ENGINEER_AGREEMENT.meta,
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ token?: string }> };

export default async function TempEngineerAgreementPage({ searchParams }: Props) {
  const { token } = await searchParams;
  let signToken = token?.trim() || "";
  if (!signToken) {
    const user = await getCurrentUser();
    const email = user?.email?.trim().toLowerCase();
    if (email) {
      const open = await getOpenTempEngineerByEmail(email);
      if (open?.status === "invited" && open.agreement_sign_token) {
        signToken = open.agreement_sign_token;
      }
    }
  }
  const canView = await canViewInviteOnlyAgreement({
    kind: "temp_engineer",
    token: signToken || null,
  });
  if (!canView) {
    return (
      <InviteOnlyLegalGate
        title={TEMP_ENGINEER_AGREEMENT.title}
        description="This agreement is private to invited temporary engineers. Sign in with the invited email, or open the personal sign link from your invite email."
      />
    );
  }

  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">{TEMP_ENGINEER_AGREEMENT.title}</h1>
        <p className="esi-careers-role__meta">
          Last updated: {TEMP_ENGINEER_AGREEMENT.lastUpdated} · Version{" "}
          {TEMP_ENGINEER_AGREEMENT.version}
        </p>
      </header>

      <div className="esi-careers-role__prose">
        <TempEngineerAgreementBody />
        <p>
          Also see <Link href="/legal/terms">Terms</Link> and{" "}
          <Link href="/legal/privacy">Privacy Policy</Link>. After signing, open the{" "}
          <Link href="/engineer">engineer portal</Link>.
        </p>

        <section id="acceptance">
          <h2>Sign here</h2>
          {signToken ? (
            <div className="esi-legal-accept-block">
              <TempEngineerSignClient token={signToken} embedded />
            </div>
          ) : (
            <p className="esi-careers-role__meta">
              Open your personal sign link from email, or sign from the engineer portal while signed
              in with the invited email.
            </p>
          )}
        </section>
      </div>
    </article>
  );
}
