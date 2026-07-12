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
  title: `${BETA_AGREEMENT.title} | Esi`,
  description: BETA_AGREEMENT.meta,
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ token?: string }> };

export default async function BetaAgreementPage({ searchParams }: Props) {
  const { token } = await searchParams;
  const canView = await canViewInviteOnlyAgreement({ kind: "beta", token });
  if (!canView) {
    return (
      <InviteOnlyLegalGate
        title={BETA_AGREEMENT.title}
        description="This agreement is private to invited beta participants. We email a personal sign link when you are approved to join."
      />
    );
  }

  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">{BETA_AGREEMENT.title}</h1>
        <p className="esi-careers-role__meta">
          Last updated: {BETA_AGREEMENT.lastUpdated} · Version {BETA_AGREEMENT.version}
        </p>
      </header>

      <div className="esi-careers-role__prose">
        <p>
          This Beta Program Agreement (&quot;Agreement&quot;) is between {COMPANY_LEGAL_NAME} doing
          business as {COMPANY_DBA} ({COMPANY_SITE}) and you (&quot;Participant&quot;,
          &quot;you&quot;). If you do not agree, do not use the beta or share any non-public
          information about it.
        </p>

        <section id="purpose">
          <h2>1. Purpose</h2>
          <p>
            You are personally invited to test pre-release software, services, and related materials
            (collectively, the &quot;Beta&quot;). Public visibility of marketing pages does not make
            the Beta a generally available product. The Beta may be incomplete, unreliable, change
            without notice, or end. You participate at your own risk and should keep local backups of
            your design files. Feedback helps us improve the product. In exchange for access, you
            agree to keep Confidential Information secret and to assign certain rights as described
            below.
          </p>
        </section>

        <section id="confidential">
          <h2>2. Confidential Information</h2>
          <p>
            &quot;Confidential Information&quot; means all non-public information relating to the
            Beta or to {COMPANY_DBA}, whether disclosed in writing, orally, visually, or by access
            to systems, including without limitation:
          </p>
          <ul>
            <li>
              Product features, UI, workflows, roadmaps, bugs, performance, and unreleased
              capabilities
            </li>
            <li>
              Architecture, algorithms, data models, APIs, plugins (including Echo), source or
              object code, and technical documentation
            </li>
            <li>
              Business plans, pricing experiments, metrics, invite codes, member lists, and partner
              discussions
            </li>
            <li>
              Screenshots, recordings, demos, or descriptions that would reveal non-public product
              detail
            </li>
            <li>
              Any information marked confidential or that a reasonable person would understand is
              not public
            </li>
          </ul>
          <p>Confidential Information does not include information that you can prove:</p>
          <ul>
            <li>Was already public through no fault of yours</li>
            <li>Was rightfully in your possession without confidentiality duty before disclosure</li>
            <li>Was independently developed without use of Confidential Information</li>
            <li>Was disclosed to you by a third party without breach of a duty to us</li>
          </ul>
        </section>

        <section id="trade-secrets">
          <h2>3. Trade secrets &amp; patents</h2>
          <p>
            You acknowledge that {COMPANY_DBA} may rely on trade secret and confidentiality
            protection for the Beta and related know-how, including where patent protection is
            unavailable, not sought, or incomplete. Unauthorized disclosure can destroy trade secret
            status. You agree not to take any action that would impair those protections.
          </p>
        </section>

        <section id="obligations">
          <h2>4. Your confidentiality obligations</h2>
          <ul>
            <li>
              Use Confidential Information only to evaluate and use the Beta for your own legitimate
              design or engineering work.
            </li>
            <li>
              Do not disclose Confidential Information to anyone outside your immediate need-to-know
              colleagues who are bound by written confidentiality obligations at least as protective
              as this Agreement, and only with our prior written consent for external sharing.
            </li>
            <li>
              Do not post, publish, livestream, or otherwise make public demos, deep feature
              walkthroughs, invite codes, or internal metrics without our written approval.
            </li>
            <li>
              Do not reverse engineer, decompile, or attempt to derive source code or underlying
              ideas from the Beta except to the limited extent applicable law prohibits this
              restriction.
            </li>
            <li>
              Protect access credentials and invite codes; do not sell, transfer, or share account
              access.
            </li>
            <li>
              If you are legally compelled to disclose Confidential Information, give us prompt
              notice (if legally allowed) so we may seek a protective order.
            </li>
          </ul>
          <p>
            These obligations continue for <strong>five (5) years</strong> after your beta access
            ends, and for trade secrets for as long as they remain trade secrets under applicable
            law.
          </p>
        </section>

        <section id="ip">
          <h2>5. Intellectual property &amp; feedback</h2>
          <ul>
            <li>
              We and our licensors own all right, title, and interest in the Beta, {COMPANY_DBA}{" "}
              marks, and related IP. This Agreement grants a limited, revocable, non-exclusive
              license to use the Beta during your authorized participation only.
            </li>
            <li>
              You assign to {COMPANY_LEGAL_NAME} all right, title, and interest in feedback,
              suggestions, ideas, and reports you provide about the Beta (&quot;Feedback&quot;),
              including any IP rights in Feedback. We may use Feedback without restriction or
              compensation to you.
            </li>
            <li>
              You retain ownership of your own design files and content you create with the product,
              subject to our Terms and Privacy Policy.
            </li>
          </ul>
        </section>

        <section id="conduct">
          <h2>6. Conduct &amp; fair use</h2>
          <ul>
            <li>
              Follow <Link href="/legal/usage-limits">Usage limits</Link> and do not abuse capacity,
              scrape, or disrupt the service.
            </li>
            <li>
              Do not use the Beta to build a competing product by copying Confidential Information.
            </li>
            <li>
              Paid beta is currently ${BETA_PRICE_USD}/month (plus tax) via Stripe unless we state
              otherwise at checkout. Billing and cancellation follow our{" "}
              <Link href="/legal/terms">Terms</Link>.
            </li>
          </ul>
        </section>

        <section id="disclaimer">
          <h2>7. Disclaimer &amp; limitation</h2>
          <p>
            THE BETA IS PROVIDED &quot;AS IS&quot; WITHOUT WARRANTIES OF ANY KIND. TO THE MAXIMUM
            EXTENT PERMITTED BY LAW, {COMPANY_LEGAL_NAME} IS NOT LIABLE FOR INDIRECT, INCIDENTAL,
            SPECIAL, CONSEQUENTIAL, OR LOST-PROFITS DAMAGES, OR FOR LOSS OF DATA ARISING FROM BETA
            USE. OUR AGGREGATE LIABILITY UNDER THIS AGREEMENT IS LIMITED TO THE FEES YOU PAID US FOR
            THE BETA IN THE THREE (3) MONTHS BEFORE THE CLAIM.
          </p>
        </section>

        <section id="term">
          <h2>8. Term &amp; termination</h2>
          <p>
            This Agreement starts when you submit acceptance via the personal sign link we email you,
            and continues until your access ends. We may suspend or end beta access at any time.
            Sections 2–5, 7, and 9 survive termination.
          </p>
        </section>

        <section id="general">
          <h2>9. General</h2>
          <ul>
            <li>
              Governing law: laws of the State of Delaware, USA, excluding conflict-of-law rules,
              unless mandatory local consumer law requires otherwise.
            </li>
            <li>
              This Agreement plus the Terms and Privacy Policy are the entire agreement on this
              subject. If there is a conflict on confidentiality or Feedback IP, this Agreement
              controls.
            </li>
            <li>
              Head Beta Leads are also bound by the {HEAD_LEAD_AGREEMENT.title}, provided privately
              when engaged as a Lead.
            </li>
            <li>
              Not legal advice. We may update this Agreement; material changes for active
              participants will be emailed for re-acceptance when required. Have counsel review for
              your situation.
            </li>
          </ul>
        </section>

        <section id="acceptance">
          <h2>10. Acceptance</h2>
          <p>
            You accept this Agreement by checking &quot;I accept&quot; and submitting on the personal
            sign page we email you. We keep a record of that submission (time, agreement version, and
            related metadata) for each person who signs. Using the Beta after signing confirms
            continued acceptance.
          </p>
          <p>
            Invite-only · confidential beta · use at your own risk. {COMPANY_LEGAL_NAME} (&quot;
            {COMPANY_DBA}&quot;, &quot;we&quot;, &quot;us&quot;) operates a pre-release product.{" "}
            {COMPANY_SITE} may be publicly reachable, but beta product access is limited to
            authorized invitees. Much of what you see may be protected as a trade secret rather than
            by patent. By signing this Agreement you also agree to our{" "}
            <Link href="/legal/terms">Terms of Service</Link>,{" "}
            <Link href="/legal/privacy">Privacy Policy</Link>, and{" "}
            <Link href="/legal/usage-limits">Usage limits</Link>, and you use the Beta at your own
            risk.
          </p>
        </section>

        <p>Questions: reply to your onboarding email, or use the contact form on the site.</p>
      </div>
    </article>
  );
}
