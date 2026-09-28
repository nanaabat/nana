import type { Metadata } from "next";
import Link from "next/link";
import { DOUD_CAMPUS_PRIVACY, DOUD_CAMPUS_SUPPORT_EMAIL, DOUD_CAMPUS_TERMS } from "@/lib/doud-campus/program";

export const metadata: Metadata = {
  title: "Doud Campus Privacy | Esi",
  description: "Privacy policy for the Doud Campus student track. Not a school record system.",
};

const OPERATOR = "Aba, Inc, doing business as Esi";

export default function DoudCampusPrivacyPage() {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">Privacy Policy: Doud Campus</h1>
        <p className="esi-careers-role__meta">
          Effective {DOUD_CAMPUS_PRIVACY.lastUpdated}. Operator: {OPERATOR} (&quot;Aba,&quot; &quot;we,&quot; &quot;us&quot;).
          Licensed counsel should review this before the first charge.
        </p>
      </header>
      <div className="esi-careers-role__prose">
        <p>
          This policy explains what we collect when you use Doud Campus, why, and your choices. It works
          with the <Link href={DOUD_CAMPUS_TERMS.href}>Doud Campus Terms</Link>.
        </p>

        <section>
          <h2>1. Who this covers</h2>
          <p>
            People who visit or sign up for Doud Campus, the student paid beta, on tryesi.com. We are an
            independent product. We are not your school, and this is not a school education-record system.
          </p>
          <p>
            Doud Campus is not affiliated with, sponsored by, or endorsed by any school, college, or
            university. A school email, or picking your school on the form, does not create an official
            campus relationship.
          </p>
        </section>

        <section>
          <h2>2. What we collect</h2>
          <p>You give us:</p>
          <ul>
            <li>Name, school email (often .edu), phone number, school, major, and optional Instagram, X, and TikTok.</li>
            <li>Design tools, versioning or sync tools, and AI tools you already use.</li>
            <li>Tuesday and Thursday meeting preference (morning, afternoon, or evening).</li>
            <li>That you are 18 or older, and that you agree to the Terms and this Privacy Policy.</li>
          </ul>
          <p>
            If you continue with Google, we receive the basic account data needed to sign you in, such as
            name, email, and profile identifiers. We request only the scopes we configure.
          </p>
          <p>
            Stripe (or a similar processor) handles card numbers. We keep payment status, customer and
            subscription ids, and limited billing metadata. We do not store full card numbers.
          </p>
          <p>
            We may also collect device and browser type, IP address, approximate location, pages viewed,
            referring URLs, and cookies or similar tools for session, security, and analytics if those are
            enabled.
          </p>
          <p>
            Once you are in, we process content you save through Doud (sketches, versions, notes) as needed
            for versioning and collaboration, plus support messages you send us.
          </p>
          <p>
            We also store how you use Doud and Esi (commands, pages, Chronicle, Vaults, II.I, and the other
            product experiences) and an index of geometry you build: hashes, counts, and vault or chronicle
            references. Mesh bytes are not written into analytics events. See section 4.
          </p>
        </section>

        <section>
          <h2>3. How we use information</h2>
          <ul>
            <li>Create and secure your account.</li>
            <li>Place you in a crew and email meeting details.</li>
            <li>Process payment and prevent fraud.</li>
            <li>Operate, improve, and debug Doud Campus.</li>
            <li>Send service messages about billing, scheduling, and security.</li>
            <li>Use your phone for account recovery and crew logistics only. We do not send marketing texts.</li>
            <li>Comply with law and enforce the Terms.</li>
          </ul>
          <p>
            We do not sell your personal information for money. The student Join page is meant to run
            without advertising pixels (Meta, Google Ads, TikTok, and similar). If any such pixel is live,
            we will say so here and provide a Do Not Sell or Share link. Saying we do not sell for money is
            not enough if data is shared for ads.
          </p>
        </section>

        <section>
          <h2>4. AI and model training</h2>
          <p>
            Doud Campus students agree, in the Terms, that we may learn from how they use Doud and Esi and
            from the geometry they build, and use that to train models that improve Doud. Signing the Terms
            and this Privacy Policy is that permission. Doud Setup does not ask again.
          </p>
          <p>
            What we keep for that work: product use (commands, lessons, pages, Chronicle, Vaults, II.I, and
            the other experiences in the product), plus an index of geometry builds (hashes, counts,
            commands, and vault or chronicle references). We do not put mesh bytes in analytics events. Full
            geometry remains in the vault store.
          </p>
          <p>
            We do not sell this information. We do not use your private files, voice, or versions to train
            general-purpose models for unrelated products. We do not store raw speech or screenshots for
            this training set.
          </p>
        </section>

        <section>
          <h2>5. Legal bases</h2>
          <p>
            If you are in a region that requires a legal basis: contract (to provide the service),
            legitimate interests (security and improving the beta), consent (where we ask, such as certain
            cookies), and legal obligation.
          </p>
        </section>

        <section>
          <h2>6. How we share</h2>
          <p>We share only as needed with:</p>
          <ul>
            <li>Processors: hosting, email, analytics if any, Stripe, and Google for sign-in.</li>
            <li>Your crew: limited profile information so the live sessions can happen.</li>
            <li>Law or safety: when required, or to protect rights and safety.</li>
            <li>A business transfer: if we merge or sell assets, with notice where required.</li>
          </ul>
          <p>We do not sell student lists to marketers.</p>
        </section>

        <section>
          <h2>7. Retention</h2>
          <ul>
            <li>Account and signup data: while the account is active, then 24 months after cancel or last activity, then delete or anonymize, unless a legal hold applies.</li>
            <li>Incomplete signup (started, payment not finished): 90 days, then delete or anonymize.</li>
            <li>Payment and tax records: 7 years, or longer if the law requires.</li>
          </ul>
        </section>

        <section>
          <h2>8. Security</h2>
          <p>
            We use reasonable technical and organizational measures. No method is perfectly secure. Keep
            your own backups of important files.
          </p>
        </section>

        <section>
          <h2>9. Age</h2>
          <p>
            Doud Campus is for people 18 or older. We do not knowingly collect personal information from
            anyone under 18. If someone under 18 signed up, email us and we will delete the account data.
            We also do not knowingly collect from children under 13. If that happens, we delete it promptly.
          </p>
        </section>

        <section>
          <h2>10. Schools</h2>
          <p>
            We are a private vendor. We collect a signup form and product use from you directly. We are not
            your school and we do not claim your official education records. A school email does not create
            a school-vendor education-record relationship unless we separately contract with your
            institution. We have not, for this self-serve student path.
          </p>
        </section>

        <section>
          <h2>11. Your choices</h2>
          <ul>
            <li>Update account info by emailing {DOUD_CAMPUS_SUPPORT_EMAIL}.</li>
            <li>Cancel the subscription in the Stripe Customer Portal, or by emailing that address.</li>
            <li>Opt out of marketing email with the unsubscribe link. We do not send marketing texts.</li>
            <li>
              California and similar laws: you may ask to know, delete, or correct personal information, and
              to opt out of sale or share. We do not sell for money. Email {DOUD_CAMPUS_SUPPORT_EMAIL} with
              the subject Privacy Request. We will verify and respond as required.
            </li>
            <li>EEA and UK: access, correction, erasure, restriction, portability, and objection where those rights apply.</li>
          </ul>
        </section>

        <section>
          <h2>12. International transfers</h2>
          <p>
            We may process data in the United States. If you access from elsewhere, you understand that
            processing happens in the U.S., with safeguards the applicable law requires.
          </p>
        </section>

        <section>
          <h2>13. Changes</h2>
          <p>
            We may update this policy by posting a new version with a new effective date. Material changes
            may also be emailed to account holders.
          </p>
        </section>

        <section>
          <h2>14. Contact</h2>
          <p>
            Privacy questions: <a href={`mailto:${DOUD_CAMPUS_SUPPORT_EMAIL}`}>{DOUD_CAMPUS_SUPPORT_EMAIL}</a>.
            A street mailing address is not published on this page yet. Write to that email for mail.
          </p>
        </section>
      </div>
    </article>
  );
}
