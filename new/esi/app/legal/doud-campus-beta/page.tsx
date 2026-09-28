import type { Metadata } from "next";
import Link from "next/link";
import { DOUD_CAMPUS_PRIVACY, DOUD_CAMPUS_SUPPORT_EMAIL, DOUD_CAMPUS_TERMS } from "@/lib/doud-campus/program";

export const metadata: Metadata = {
  title: "Doud Campus Terms | Esi",
  description: "Terms for the Doud Campus student track. Independent of your school. Price is shown at checkout.",
};

const OPERATOR = "Aba, Inc, doing business as Esi";

export default function DoudCampusBetaTermsPage() {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">Terms of Service: Doud Campus</h1>
        <p className="esi-careers-role__meta">
          Effective {DOUD_CAMPUS_TERMS.lastUpdated}. Operator: {OPERATOR} (&quot;Aba,&quot; &quot;we,&quot; &quot;us&quot;).
          Licensed counsel should review this before the first charge.
        </p>
      </header>
      <div className="esi-careers-role__prose">
        <p>
          These terms cover Doud Campus, the student track at tryesi.com/joindoudcampus. They sit with the{" "}
          <Link href={DOUD_CAMPUS_PRIVACY.href}>Doud Campus Privacy Policy</Link>. The Stripe merchant name
          must match {OPERATOR}.
        </p>

        <section>
          <h2>1. Agreement</h2>
          <p>
            By creating an account, continuing with Google, checking &quot;I agree,&quot; or using Doud Campus, you
            agree to these Terms and the Privacy Policy. If you do not agree, do not use the service.
          </p>
        </section>

        <section>
          <h2>2. Who may join</h2>
          <p>
            Doud Campus is for students 18 or older. By joining you represent that you are at least 18. We do
            not knowingly enroll anyone under 18. If we learn an account is under 18, we delete it.
          </p>
        </section>

        <section>
          <h2>3. What Doud Campus is</h2>
          <p>
            Doud Campus is an independent student beta: cross-school crews that meet live, typically Tuesday
            and Thursday, while you make. Doud is a voice sketch buddy and versioning layer. Rhino and
            Illustrator come first. More tools may follow.
          </p>
          <p>
            Doud Campus is not affiliated with, sponsored by, or endorsed by any school, college, or
            university, including yours. A school email does not make this an official campus offering.
          </p>
          <p>
            This path is the student track only. It is not a company or team pilot. Company pilots are a
            separate offer.
          </p>
          <p>
            This is a beta. Features may change, break, pause, or end. Work may be interrupted. Files or
            history may be incomplete or lost. Keep your own backups. We provide the service as is during beta.
          </p>
        </section>

        <section>
          <h2>4. Account and school email</h2>
          <p>
            You must give accurate information: name, school, contact details, tools, and availability. We
            may require a school (.edu) email. You are responsible for your account and for activity under
            it. Do not share login credentials.
          </p>
        </section>

        <section>
          <h2>5. Paid student plan, billing, renewal, and cancel</h2>
          <p>
            Doud Campus is a paid student plan. The Join page does not show a dollar amount. Price, billing
            period, and renewal terms are shown at checkout before you are charged.
          </p>
          <ul>
            <li>Subscriptions auto-renew at the then-current student price unless you cancel before the renewal date.</li>
            <li>You authorize us and our payment processor (Stripe) to charge your payment method on a recurring basis.</li>
            <li>
              Cancel anytime in the Stripe Customer Portal, or by emailing{" "}
              <a href={`mailto:${DOUD_CAMPUS_SUPPORT_EMAIL}`}>{DOUD_CAMPUS_SUPPORT_EMAIL}</a>. Cancellation
              stops future renewals. It does not automatically refund the current period unless the law
              requires it, or the next sentence applies.
            </li>
            <li>
              No refunds or credits for partial billing periods except where the law requires them. We may
              refund a first charge within 7 days of the initial payment if you cancel and have not
              substantially used crew sessions.
            </li>
          </ul>
          <p>If a charge fails, we may suspend access until payment succeeds.</p>
        </section>

        <section>
          <h2>6. Crews and meetings</h2>
          <p>
            Tuesday and Thursday windows (morning, afternoon, or evening) are preferences only. We place
            crews and email the meeting time. Grouping and the month structure (your city, then mixed
            cities, then what those months teach) may change. Sessions may continue through fall break week
            and Thanksgiving week. We do not guarantee a specific crew mix, size, or school balance.
          </p>
        </section>

        <section>
          <h2>7. Acceptable use</h2>
          <p>
            Do not harass others, upload unlawful or infringing content, break or scrape the service, misuse
            others&apos; data, misrepresent your identity or school, or use the service for anything illegal. We
            may suspend or end accounts that violate these Terms.
          </p>
        </section>

        <section>
          <h2>8. Your content</h2>
          <p>
            You keep ownership of what you create. You grant us a limited license to host, process, display,
            and back up your content as needed to run Doud Campus, including versioning, crew features, and
            support. You represent that you have the rights to what you upload.
          </p>
        </section>

        <section>
          <h2>9. AI and model training</h2>
          <p>
            By agreeing to these Terms and the Privacy Policy, you agree that we may store how you use Doud
            and Esi, and index the geometry you build, so we can train models that improve Doud. That
            agreement is the permission. Setup does not ask a separate yes.
          </p>
          <p>
            We keep commands, counts, hosts, pages, Chronicle and Vault references, and content hashes. Mesh
            bytes stay out of analytics events. The geometry itself stays in your vault. We do not sell this
            data. We do not use it to train general-purpose models for unrelated products. We do not store
            raw speech or screenshots in this training set.
          </p>
        </section>

        <section>
          <h2>10. Third-party services</h2>
          <p>
            Signup and login may use Google. Payments may use Stripe. Their terms and privacy policies also
            apply to their processing. We aim to request only the Google scopes needed to run the account.
          </p>
        </section>

        <section>
          <h2>11. Communications</h2>
          <p>
            We may email you about your account, billing, crew placement, and service changes. If you give a
            phone number, we use it for account recovery and crew logistics only. We do not send marketing
            texts. If we later offer optional marketing SMS, we will ask separately, leave that box
            unchecked, and will not make that consent a condition of purchase.
          </p>
        </section>

        <section>
          <h2>12. Disclaimers</h2>
          <p>
            To the maximum extent allowed by law, the service is provided as is and as available, without
            warranties of any kind, whether express or implied, including merchantability, fitness for a
            particular purpose, and non-infringement. We do not warrant uninterrupted or error-free
            operation, or that your make will be preserved without loss.
          </p>
        </section>

        <section>
          <h2>13. Limitation of liability</h2>
          <p>
            To the maximum extent allowed by law, we and our affiliates will not be liable for indirect,
            incidental, special, consequential, or punitive damages, or for lost profits, data, or goodwill.
            Our total liability for any claim arising out of these Terms or the service will not exceed the
            amounts you paid us for Doud Campus in the twelve months before the claim, or $100 if you have
            paid nothing. Some places do not allow certain limits. In those places, our liability is limited
            to the fullest extent permitted.
          </p>
        </section>

        <section>
          <h2>14. Indemnity</h2>
          <p>
            You will defend and indemnify us against claims arising from your content, your misuse of the
            service, or your breach of these Terms, to the extent allowed by law.
          </p>
        </section>

        <section>
          <h2>15. Changes and termination</h2>
          <p>
            We may update these Terms by posting a new version with a new effective date. Material changes
            for paid users may also be emailed. Continued use after the effective date means you accept the
            changes. We may suspend or end the beta or your access. If we discontinue the paid service, we
            will handle prepaid periods as the law requires or as we reasonably announce.
          </p>
        </section>

        <section>
          <h2>16. Governing law</h2>
          <p>
            These Terms are governed by the laws of the Commonwealth of Massachusetts, USA, excluding
            conflict-of-law rules, unless counsel selects another state for the entity. Courts in Boston,
            Massachusetts have exclusive venue, except where that is prohibited for consumers.
          </p>
        </section>

        <section>
          <h2>17. Contact</h2>
          <p>
            Questions: <a href={`mailto:${DOUD_CAMPUS_SUPPORT_EMAIL}`}>{DOUD_CAMPUS_SUPPORT_EMAIL}</a>.
            A street mailing address is not published on this page yet. Write to that email for mail.
          </p>
        </section>
      </div>
    </article>
  );
}
