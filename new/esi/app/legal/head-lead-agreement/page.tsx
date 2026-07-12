import type { Metadata } from "next";
import Link from "next/link";
import { InviteOnlyLegalGate } from "@/components/legal/InviteOnlyLegalGate";
import { canViewInviteOnlyAgreement } from "@/lib/legal/can-view-invite-agreement";
import {
  BETA_AGREEMENT,
  COMPANY_DBA,
  COMPANY_LEGAL_NAME,
  COMPANY_SITE,
  HEAD_LEAD_AGREEMENT,
} from "@/lib/legal/beta-program-agreements";
import { BETA_PRICE_USD } from "@/types/billing";

export const metadata: Metadata = {
  title: `${HEAD_LEAD_AGREEMENT.title} | Esi`,
  description: HEAD_LEAD_AGREEMENT.meta,
  robots: { index: false, follow: false },
};

const POD_SIZE = 100;

type Props = { searchParams: Promise<{ token?: string }> };

export default async function HeadLeadAgreementPage({ searchParams }: Props) {
  const { token } = await searchParams;
  const canView = await canViewInviteOnlyAgreement({ kind: "head_lead", token });
  if (!canView) {
    return (
      <InviteOnlyLegalGate
        title={HEAD_LEAD_AGREEMENT.title}
        description="This contract is private to Head Beta Leads. We email a personal sign link after screening when we move forward."
      />
    );
  }

  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">{HEAD_LEAD_AGREEMENT.title}</h1>
        <p className="esi-careers-role__meta">
          Last updated: {HEAD_LEAD_AGREEMENT.lastUpdated} · Version {HEAD_LEAD_AGREEMENT.version}
        </p>
      </header>

      <div className="esi-careers-role__prose">
        <p>
          This Head Beta Lead Agreement (&quot;Agreement&quot;) is between {COMPANY_LEGAL_NAME}{" "}
          doing business as {COMPANY_DBA} ({COMPANY_SITE}) and the individual named in the
          onboarding email or roster (&quot;Lead&quot;, &quot;you&quot;). The Effective Date is the
          date you submit acceptance on the personal sign page we email you.
        </p>

        <section id="status">
          <h2>1. Independent contractor status</h2>
          <ul>
            <li>
              You are an independent contractor, not an employee, partner, or agent with authority
              to bind the Company except as we expressly authorize in writing.
            </li>
            <li>
              You are responsible for your own taxes (including any 1099 or local equivalent),
              insurance, and benefits. We do not provide employee benefits or unemployment coverage.
            </li>
            <li>
              You may work for others. There is no exclusivity except the non-solicit in Section 9.
            </li>
          </ul>
        </section>

        <section id="scope">
          <h2>2. Scope of work</h2>
          <p>During the program term, you will:</p>
          <ol>
            <li>
              Complete training as scheduled by the Company. Training is typically about one part-time week; exact
              schedule is set with you and is a guideline for readiness, not an hourly employment schedule.
            </li>
            <li>
              Recruit and onboard paying beta members with your assigned invite codes, coach a pod of up to{" "}
              {POD_SIZE} attributed paying members, host pod office hours as needed, participate in program check-ins,
              and submit a weekly feedback digest. Suggested pace during a recruit sprint is part-time (often on the
              order of several hours per day, not to exceed roughly 40–50 hours in a week unless you choose otherwise).
              These figures are planning guidelines for quality and capacity, not a wage clock.
            </li>
            <li>
              Escalate enterprise intros to the Company. You do not close enterprise deals unless we
              authorize that in writing.
            </li>
            <li>
              Represent the product honestly: beta status, fair use, and no income guarantees to
              recruits.
            </li>
          </ol>
          <p>
            You control your methods and schedule within program goals. <strong>Pay is not an hourly wage</strong>; it
            is results-based referral compensation as set out below. Nothing in this Agreement creates an employment
            relationship.
          </p>
        </section>

        <section id="compensation">
          <h2>3. Compensation</h2>
          <ul>
            <li>
              Paying beta members subscribe at ${BETA_PRICE_USD}/month (plus tax) unless checkout
              states otherwise.
            </li>
            <li>
              <strong>Lead share:</strong> the monthly dollar amount per <strong>active</strong>{" "}
              paying member attributed to your invite code(s), as stated in your signed payment
              agreement / offer email (the &quot;Agreed Rate&quot;). Example: if the Agreed Rate is
              $5 and you recruit and manage 10 testers, you earn $50 that month while those seats
              stay active.
            </li>
            <li>
              Company keeps the remainder of each attributed subscription (before payment-processor
              fees). Lead share is not a cut you set yourself; it is the Agreed Rate we confirm
              with you before provision.
            </li>
            <li>
              Full pod ({POD_SIZE} active attributed seats): Agreed Rate × {POD_SIZE} while those
              seats remain active.
            </li>
            <li>
              Enterprise finder (optional): 5% of the first invoice on intros you originated and the
              Company closed, if we confirm attribution in writing.
            </li>
          </ul>
          <p>
            <strong>Payment rules:</strong>
          </p>
          <ul>
            <li>Pay only while the attributed subscription status is active.</li>
            <li>No pay on your own seat.</li>
            <li>
              <strong>One-level only</strong>: no compensation on other Leads&apos; recruits or any
              multi-level downline. Multi-level / MLM schemes are prohibited.
            </li>
            <li>Payout cadence: weekly or biweekly in arrears, or as shown in the Lead portal.</li>
            <li>
              Clawback: refunds or chargebacks within 14 days reverse the related Lead share.
            </li>
            <li>
              Payout policy for your cohort may be &quot;as you go&quot; or &quot;pod complete&quot;
              as recorded when we add you to the roster.
            </li>
          </ul>
        </section>

        <section id="confidential">
          <h2>4. Confidentiality &amp; trade secrets</h2>
          <p>
            You are bound by the confidentiality, trade-secret, and Feedback IP terms in the{" "}
            {BETA_AGREEMENT.title} (provided privately with your beta participation), which are
            incorporated here. In addition, as a Lead you will receive heightened access (invite
            codes, member lists, pod metrics, training materials, payout data). You agree to:
          </p>
          <ul>
            <li>
              Keep all non-public product, program, roster, and compensation information strictly
              confidential.
            </li>
            <li>
              Not disclose invite codes, member emails, or pod performance publicly or to
              competitors.
            </li>
            <li>
              Not use Confidential Information to build or assist a competing product or recruiting
              scheme.
            </li>
            <li>
              Acknowledge that the Company may rely on trade secret protection where patents are
              unavailable or not sought, and that unauthorized disclosure can destroy that
              protection.
            </li>
          </ul>
          <p>
            Confidentiality survives for five (5) years after termination, and for trade secrets for
            as long as they remain trade secrets.
          </p>
        </section>

        <section id="ip">
          <h2>5. Intellectual property</h2>
          <ul>
            <li>
              Work product, training materials you create for the program, Feedback, and materials
              created for the Company are assigned to {COMPANY_LEGAL_NAME}.
            </li>
            <li>You keep pre-existing IP you owned before the Effective Date.</li>
            <li>
              Company marks and product IP remain ours. No trademark license for paid ads without
              written approval.
            </li>
          </ul>
        </section>

        <section id="marketing">
          <h2>6. Marketing &amp; conduct</h2>
          <ul>
            <li>No income guarantees to recruits. No MLM or multi-level claims.</li>
            <li>
              FTC-style honesty: disclose that you may earn a share of subscriptions you refer when
              that is material to the invitation.
            </li>
            <li>No harassment, fraud, or misrepresentation of beta readiness.</li>
            <li>
              Disclose program limits to recruits (invite-gated beta, fair use, pod size) and point
              them to <Link href="/legal/usage-limits">Usage limits</Link>.
            </li>
          </ul>
        </section>

        <section id="term">
          <h2>7. Term &amp; termination</h2>
          <ul>
            <li>
              Default program term runs through the end of the then-current Head Lead sprint (or as
              stated in your onboarding email), renewable by written agreement.
            </li>
            <li>Either party may terminate with 7 days written notice (email is enough).</li>
            <li>
              We may terminate immediately for fraud, harassment, multi-level schemes, material
              breach, or misuse of Confidential Information.
            </li>
            <li>
              On termination: invite codes may be reassigned. Lead share continues only for
              already-attributed <strong>active</strong> seats through the end of the then-current
              paid month, then stops, unless we state a different policy in writing.
            </li>
          </ul>
        </section>

        <section id="liability">
          <h2>8. Disclaimer &amp; liability</h2>
          <p>
            THE BETA AND PROGRAM TOOLS ARE PROVIDED &quot;AS IS.&quot; TO THE MAXIMUM EXTENT
            PERMITTED BY LAW, OUR AGGREGATE LIABILITY UNDER THIS AGREEMENT IS LIMITED TO THE LEAD
            SHARE ACTUALLY PAID TO YOU IN THE THREE (3) MONTHS BEFORE THE CLAIM. WE ARE NOT LIABLE
            FOR INDIRECT OR CONSEQUENTIAL DAMAGES.
          </p>
        </section>

        <section id="nonsolicit">
          <h2>9. Non-solicit</h2>
          <p>
            During the term and for sixty (60) days after, you will not knowingly solicit paying
            {COMPANY_DBA} beta members attributed to the Company&apos;s program to cancel and move
            to a competing design-collaboration product using Confidential Information obtained as a
            Lead. General advertising not targeted at those members is allowed.
          </p>
        </section>

        <section id="general">
          <h2>10. General</h2>
          <ul>
            <li>
              Governing law: State of Delaware, USA, excluding conflict-of-law rules, unless
              mandatory local law requires otherwise.
            </li>
            <li>
              This Agreement, the {BETA_AGREEMENT.title}, Terms, and Privacy Policy are the entire
              agreement on this engagement. On contractor pay and Lead duties, this Agreement
              controls; on product confidentiality and Feedback IP, the stricter confidentiality
              terms control.
            </li>
            <li>
              Acceptance is by checking &quot;I accept&quot; and submitting on the personal sign
              page. Company signature may appear as the authorized admin who adds you to the Head
              Lead roster.
            </li>
            <li>
              Not legal advice. Have counsel review before relying on this for tax, employment
              classification (including whether any schedule guidelines could affect independent-contractor
              status under rules such as California AB5 or similar tests), or local compliance. We may
              update this Agreement; material changes for active Leads will be emailed for
              re-acceptance when required.
            </li>
          </ul>
        </section>

        <section id="acceptance">
          <h2>11. Acceptance</h2>
          <p>
            You accept this Agreement by checking &quot;I accept&quot; and submitting on the personal
            sign page we email you. We keep a record of that submission (time, agreement version,
            agreed pay rate, and related metadata) for each person who signs.
          </p>
          <p>
            Independent contractor + confidentiality. This Agreement engages you as a Head Beta Lead
            for {COMPANY_LEGAL_NAME} (&quot;{COMPANY_DBA}&quot;, &quot;Company&quot;, &quot;we&quot;).
            You are not an employee. By signing you also agree to follow the {BETA_AGREEMENT.title}{" "}
            (provided privately), our <Link href="/legal/terms">Terms</Link>, and{" "}
            <Link href="/legal/usage-limits">Usage limits</Link>.
          </p>
        </section>

        <p>Questions: reply to your onboarding email, or use the contact form on the site.</p>
      </div>
    </article>
  );
}
