import type { Metadata } from "next";
import Link from "next/link";
import { TempEngineerSignClient } from "@/components/legal/TempEngineerSignClient";
import { InviteOnlyLegalGate } from "@/components/legal/InviteOnlyLegalGate";
import { getCurrentUser } from "@/lib/auth/session";
import { getOpenTempEngineerByEmail } from "@/lib/db/temporary-engineer-access";
import { canViewInviteOnlyAgreement } from "@/lib/legal/can-view-invite-agreement";
import {
  COMPANY_DBA,
  COMPANY_LEGAL_NAME,
  COMPANY_SITE,
  TEMP_ENGINEER_AGREEMENT,
} from "@/lib/legal/beta-program-agreements";

export const metadata: Metadata = {
  title: `${TEMP_ENGINEER_AGREEMENT.title} | Esi`,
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
        <p>
          This Agreement is between {COMPANY_LEGAL_NAME} doing business as {COMPANY_DBA} (
          {COMPANY_SITE}) (&quot;Company&quot;, &quot;we&quot;) and the individual named in the
          invite (&quot;Engineer&quot;, &quot;you&quot;). The Effective Date is the date you submit
          acceptance while signed in. By signing you also agree to our{" "}
          <Link href="/legal/terms">Terms</Link> and <Link href="/legal/privacy">Privacy Policy</Link>
          .
        </p>

        <section id="purpose">
          <h2>1. Purpose and temporary access</h2>
          <p>
            Company grants you temporary, personal, non-transferable, revocable access to certain
            systems and Confidential Information so you can provide limited technical assistance
            (the &quot;Services&quot;). Access may include GitHub repositories and product documents
            as Company authorizes. You do <strong>not</strong> receive Admin OS access.
          </p>
          <ul>
            <li>Use only accounts and channels Company authorizes.</li>
            <li>Do not share credentials or expand access for others.</li>
            <li>
              Access ends on the Access End Date in your invite, or earlier if Company terminates
              access.
            </li>
          </ul>
        </section>

        <section id="contractor">
          <h2>2. Independent contractor status</h2>
          <ul>
            <li>
              You are an independent contractor, not an employee, partner, or agent with authority
              to bind Company.
            </li>
            <li>
              Nothing here creates employment, benefits, unemployment coverage, or equity unless a
              separate signed writing says so.
            </li>
            <li>You are responsible for your own taxes and tools unless Company provides them.</li>
          </ul>
        </section>

        <section id="confidential">
          <h2>3. Confidentiality</h2>
          <p>
            &quot;Confidential Information&quot; means non-public information relating to Company,
            {COMPANY_DBA}, products, code, infrastructure, customers, docs, credentials, metrics,
            and unreleased features. You will:
          </p>
          <ul>
            <li>Use Confidential Information only to perform the Services.</li>
            <li>Not disclose it to third parties without prior written consent.</li>
            <li>Not use it to compete with Company or assist anyone else.</li>
            <li>
              Return or securely destroy Company materials within 3 business days after access ends,
              when Company asks.
            </li>
          </ul>
          <p>
            Confidentiality survives for five (5) years after access ends, and for trade secrets for
            as long as they remain trade secrets.
          </p>
        </section>

        <section id="ip">
          <h2>4. Intellectual property</h2>
          <ul>
            <li>
              Company and its licensors own {COMPANY_DBA} products, software, marks, and related IP.
            </li>
            <li>
              You assign to {COMPANY_LEGAL_NAME} all right, title, and interest in work product,
              inventions, code, scripts, documentation, fixes, ideas, feedback, and materials you
              create in connection with the Services or using Confidential Information
              (&quot;Work Product&quot;), including IP rights in Work Product.
            </li>
            <li>
              To the extent eligible, Work Product is a work made for hire. If not, the assignment
              still applies.
            </li>
            <li>
              You keep pre-existing IP developed before this engagement without use of Confidential
              Information. If you include it in Work Product, you grant Company a perpetual,
              royalty-free license to use it as part of Company products.
            </li>
          </ul>
        </section>

        <section id="security">
          <h2>5. Security and acceptable use</h2>
          <ul>
            <li>Do not share passwords, API keys, or MFA codes.</li>
            <li>Do not disable logging or security controls.</li>
            <li>Access only what you need for the Services.</li>
            <li>Company may monitor authorized system access for security and compliance.</li>
          </ul>
        </section>

        <section id="termination">
          <h2>6. Term and termination</h2>
          <ul>
            <li>Either party may end access with written notice (email is enough).</li>
            <li>
              Company may terminate immediately for breach of confidentiality, IP, security, or
              acceptable-use terms, or if continued access creates risk.
            </li>
            <li>On termination, your portal access ends and GitHub/docs access should be revoked.</li>
          </ul>
        </section>

        <section id="general">
          <h2>7. General</h2>
          <ul>
            <li>
              Governing law: State of Delaware, USA, excluding conflict-of-law rules, unless
              mandatory local law requires otherwise.
            </li>
            <li>
              Acceptance is by signing in, checking &quot;I accept&quot;, and submitting on the
              personal sign page. Company keeps a record (time, version, IP, and related metadata).
            </li>
            <li>
              Not legal advice. Have counsel review for employment classification or local
              compliance when needed.
            </li>
          </ul>
        </section>

        <section id="acceptance">
          <h2>8. Acceptance</h2>
          <p>
            Sign in with the invited email, check &quot;I accept&quot;, and submit below. After
            signing, use the <Link href="/engineer">engineer portal</Link> (not Admin OS) for access
            status.
          </p>
          {signToken ? (
            <div className="esi-legal-accept-block">
              <TempEngineerSignClient token={signToken} embedded />
            </div>
          ) : (
            <p className="esi-careers-role__meta">
              Open your personal sign link from email to accept and submit on this page.
            </p>
          )}
        </section>
      </div>
    </article>
  );
}
