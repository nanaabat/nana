import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { DOUD_CAMPUS_PRIVACY, DOUD_CAMPUS_SUPPORT_EMAIL, DOUD_CAMPUS_TERMS } from "@/lib/doud-campus/program";

export const metadata: Metadata = {
  title: "Doud Campus Privacy | Esi",
  description: "Privacy policy for the Doud Campus student track. Not a school record system.",
};

const OPERATOR = "Aba, Inc, doing business as Esi";

function EmailMe() {
  return <a href={`mailto:${DOUD_CAMPUS_SUPPORT_EMAIL}`}>Email me</a>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function DoudCampusPrivacyArticle() {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">Privacy Policy: Doud Campus</h1>
        <p className="esi-careers-role__meta">
          Effective {DOUD_CAMPUS_PRIVACY.lastUpdated}. Operator: {OPERATOR} (&quot;Aba,&quot; &quot;we,&quot; &quot;us&quot;).
          This page is a draft for counsel. It is not a legal opinion. A lawyer should review it before the
          first charge.
        </p>
      </header>
      <div className="esi-careers-role__prose">
        <p>
          This policy explains what we collect when you use Doud Campus, why we collect it, and what you can
          choose. It works with the <Link href={DOUD_CAMPUS_TERMS.href}>Doud Campus Terms</Link>.
        </p>
        <p>The words are short on purpose. The rules are still real.</p>
        <p>
          Scroll to the end of this policy before you tick the privacy box. The box stays off until the end
          marker is on screen. Do the same for the Terms.
        </p>
        <p>This text is a draft for counsel. It is not a legal opinion.</p>

        <Section title="1. Who this covers">
          <p>This policy covers people who visit Doud Campus.</p>
          <p>It covers people who sign up for Doud Campus.</p>
          <p>Doud Campus is the student paid beta on tryesi.com.</p>
          <p>We are an independent product.</p>
          <p>We are not your school.</p>
          <p>This is not a school education-record system.</p>
          <p>We means {OPERATOR}.</p>
          <p>You means the person who visits, joins, pays, or uses the student track.</p>
        </Section>

        <Section title="2. Your school does not run this">
          <p>Doud Campus is not affiliated with any school, college, or university.</p>
          <p>It is not sponsored by one.</p>
          <p>It is not endorsed by one.</p>
          <p>That includes your school.</p>
          <p>A school email does not create an official campus relationship.</p>
          <p>Picking your school on the form does not create one.</p>
          <p>We do not become your registrar because you typed a school name.</p>
          <p>This &quot;not endorsed&quot; rule is in this privacy policy and in the Terms. It is a legal-document rule.</p>
          <p>Do not describe us as your school&apos;s official tool.</p>
        </Section>

        <Section title="3. What you type on the form">
          <p>You give us your name.</p>
          <p>You give us a school email. It is often an address that ends in .edu.</p>
          <p>You may give us a phone number.</p>
          <p>You give us your school.</p>
          <p>You give us your major, if you have one to list.</p>
          <p>You may give us Instagram, X, and TikTok. Those fields are optional.</p>
          <p>You tell us design tools you already use.</p>
          <p>You tell us versioning or sync tools you already use.</p>
          <p>You tell us AI tools you already use.</p>
          <p>You tell us a meeting preference.</p>
          <p>The day pair is Tuesday and Thursday, or Monday and Wednesday.</p>
          <p>The hour blocks are 9-10, 10-11, 1-2, 2-3, 6-7, or 7-8 ET.</p>
          <p>That preference is a wish. It is not a reserved seat. The Terms explain placement.</p>
          <p>You say that you are 18 or older.</p>
          <p>You say that you agree to the Terms and this Privacy Policy.</p>
          <p>We use these fields to make the account, to place a crew, and to reach you about the beta.</p>
          <p>We do not need your card number on our form. Stripe collects payment data on checkout.</p>
        </Section>

        <Section title="4. Why each field exists">
          <p>Name: so crews and receipts know who you are.</p>
          <p>School email: so we can require .edu and write to you about the account.</p>
          <p>Phone: for account recovery and crew logistics only. Not for marketing texts.</p>
          <p>School and major: so we can see the student mix. Not so we can build a school file on you.</p>
          <p>Social handles: only if you type them. We do not demand them.</p>
          <p>Tools: so we know what you already use. Rhino and Illustrator come first in the product. More tools may follow.</p>
          <p>Day pair and hour: so we can try to place you. Month 1 groups the same city. Month 2 groups different cities. Month 3 follows what those two teach.</p>
          <p>Age check: so we do not enroll someone under 18.</p>
          <p>The agree checks: so we know you opened the drafts and scrolled to each end.</p>
        </Section>

        <Section title="5. Google sign-in">
          <p>If you continue with Google, we receive basic account data needed to sign you in.</p>
          <p>That can include name, email, and profile identifiers.</p>
          <p>We request only the scopes we configure.</p>
          <p>Google&apos;s own terms and privacy policy cover Google&apos;s processing.</p>
          <p>We do not ask Google for your whole drive just to open this student account.</p>
          <p>If you stop using Google for login later, ask us with <EmailMe /> and we will follow the account rules we can actually perform.</p>
        </Section>

        <Section title="6. Payment data">
          <p>Stripe, or a similar processor, handles card numbers.</p>
          <p>We keep payment status.</p>
          <p>We keep customer and subscription ids.</p>
          <p>We keep limited billing metadata.</p>
          <p>We do not store full card numbers.</p>
          <p>The join page does not show the dollar price. Checkout does, before you are charged.</p>
          <p>The plan auto-renews until you cancel.</p>
          <p>Cancel in the Stripe Customer Portal, or use <EmailMe />.</p>
          <p>Canceling stops future renewals. It does not by itself refund the current period, except where the Terms or the law say so.</p>
          <p>A failed charge may lead us to pause access until payment works. Stripe still holds the card data, not our form.</p>
        </Section>

        <Section title="7. Device and site data">
          <p>We may collect device type and browser type.</p>
          <p>We may collect IP address.</p>
          <p>We may collect approximate location from that, not a street pin you typed.</p>
          <p>We may collect pages viewed.</p>
          <p>We may collect referring URLs.</p>
          <p>We may use cookies or similar tools for session, security, and analytics if those are enabled.</p>
          <p>A cookie can keep you signed in.</p>
          <p>A cookie can help us see that the site is up.</p>
          <p>You can use browser controls to block some cookies. The site may not stay signed in if you block the session cookie.</p>
        </Section>

        <Section title="8. What you make">
          <p>Once you are in, we process content you save through Doud.</p>
          <p>That can include sketches, versions, and notes.</p>
          <p>We process them as needed for versioning and for the crew.</p>
          <p>We also keep support messages you send us.</p>
          <p>Keep your own backups. The Terms say the beta can lose files.</p>
          <p>Your crew may see limited profile information so the live session can happen.</p>
          <p>They do not get your full payment record.</p>
          <p>They do not get your card.</p>
        </Section>

        <Section title="9. How we use information">
          <p>We use it to create and secure your account.</p>
          <p>We use it to place you in a crew and to email meeting details.</p>
          <p>We use it to process payment and to prevent fraud.</p>
          <p>We use it to operate, improve, and debug Doud Campus.</p>
          <p>We use it to send service messages about billing, scheduling, and security.</p>
          <p>We use your phone for account recovery and crew logistics only.</p>
          <p>We do not send marketing texts.</p>
          <p>We use it to comply with law and to enforce the Terms.</p>
          <p>We use the city area you give us for the month plan: month 1 same city, month 2 different cities, month 3 follows what those two teach.</p>
          <p>We use the off weeks when we plan the calendar. We will not meet the week of October 12, 2026. We will not meet the week of November 23, 2026.</p>
        </Section>

        <Section title="10. We do not sell it for money">
          <p>We do not sell your personal information for money.</p>
          <p>We do not sell student lists to marketers.</p>
          <p>The student join page is meant to run without advertising pixels.</p>
          <p>That means without Meta, Google Ads, TikTok, and similar ad pixels.</p>
          <p>If any such pixel is live, we will say so here and provide a Do Not Sell or Share link.</p>
          <p>Saying we do not sell for money is not enough if data is shared for ads. We do not intend that share on this student path.</p>
          <p>This is a draft for counsel. Ad laws change. A lawyer should check the live page before the first charge.</p>
        </Section>

        <Section title="11. AI and model training">
          <p>Signing the Terms and this policy is the yes.</p>
          <p>Doud Setup does not ask again.</p>
          <p>We store how you use Doud and Esi: Chronicle, vaults, and the other product experiences.</p>
          <p>We store an index of geometry you build: hashes, counts, commands, and vault refs.</p>
          <p>We may use that to train models that improve Doud.</p>
          <p>Mesh bytes stay out of analytics events. The geometry itself stays in your vault.</p>
          <p>We do not sell this.</p>
          <p>We do not use your private voice or stored screenshots for that training.</p>
          <p>We do not use this to train general-purpose models for unrelated products.</p>
        </Section>

        <Section title="12. Legal bases">
          <p>If you are in a region that requires a legal basis, we use these.</p>
          <p>Contract: to provide the service you asked for.</p>
          <p>Legitimate interests: security and improving the beta.</p>
          <p>Consent: where we ask, such as certain cookies.</p>
          <p>Legal obligation: where the law tells us to keep or share a record.</p>
          <p>This list is a draft for counsel. It is not a ruling about your country.</p>
          <p>If you are not in a region that uses these labels, we still use the data only for the purposes above.</p>
        </Section>

        <Section title="13. Who we share with">
          <p>We share only as needed.</p>
          <p>Processors: hosting, email, analytics if any, Stripe, and Google for sign-in.</p>
          <p>Your crew: limited profile information so the live sessions can happen.</p>
          <p>Law or safety: when required, or to protect rights and safety.</p>
          <p>A business transfer: if we merge or sell assets, with notice where required.</p>
          <p>We do not share your files with your school as an education record.</p>
          <p>We do not send your crew your payment details.</p>
          <p>A processor may only use the data to do the job we hired them to do, under their contract and the law.</p>
        </Section>

        <Section title="14. How long we keep it">
          <p>Account and signup data: while the account is active.</p>
          <p>Then 24 months after cancel or last activity.</p>
          <p>Then we delete or anonymize, unless a legal hold applies.</p>
          <p>Incomplete signup, if you started and payment did not finish: 90 days, then delete or anonymize.</p>
          <p>Payment and tax records: 7 years, or longer if the law requires.</p>
          <p>A legal hold means we must pause deletion for a claim, a law, or a dispute.</p>
          <p>Backups can lag the live delete by a short time. We do not use a backup to rebuild a closed account for fun.</p>
          <p>Support mail may stay with the account timeline described above.</p>
        </Section>

        <Section title="15. Security">
          <p>We use reasonable technical and organizational measures.</p>
          <p>No method is perfectly secure.</p>
          <p>Keep your own backups of important files.</p>
          <p>Do not share your login.</p>
          <p>Use the .edu account you control.</p>
          <p>Tell us with <EmailMe /> if you think someone else got in.</p>
          <p>We may suspend access to stop harm. The Terms also allow that.</p>
        </Section>

        <Section title="16. Age">
          <p>Doud Campus is for people 18 or older.</p>
          <p>We do not knowingly collect personal information from anyone under 18.</p>
          <p>If someone under 18 signed up, use <EmailMe /> and we will delete the account data.</p>
          <p>We also do not knowingly collect from children under 13.</p>
          <p>If that happens, we delete it promptly.</p>
          <p>Do not enter a younger student&apos;s name on this form.</p>
          <p>The age rule is ours. It is not a school enrollment rule.</p>
        </Section>

        <Section title="17. Schools and records">
          <p>We are a private vendor.</p>
          <p>We collect a signup form and product use from you directly.</p>
          <p>We are not your school.</p>
          <p>We do not claim your official education records.</p>
          <p>A school email does not create a school-vendor education-record relationship.</p>
          <p>That relationship would need a separate contract with your institution.</p>
          <p>We have not made that contract for this self-serve student path.</p>
          <p>Your grades, your transcript, and your school file stay with your school. We do not ask you to upload them for this beta.</p>
          <p>If you choose to type a major, that is a signup field, not an official record we keep for the school.</p>
        </Section>

        <Section title="18. Meetings and the data they need">
          <p>To place a crew we read your day pair and your hour wish.</p>
          <p>Tuesday and Thursday, or Monday and Wednesday.</p>
          <p>Hours: 9-10, 10-11, 1-2, 2-3, 6-7, or 7-8 ET.</p>
          <p>Those are preferences only. We email the time we can actually place.</p>
          <p>Month 1 uses the city area so the cohort can mix people from the same city.</p>
          <p>Month 2 uses city areas so the cohort can mix people from different cities.</p>
          <p>Month 3 follows what those two months teach. We may keep notes on what worked, in aggregated form when we can.</p>
          <p>We will not meet the week of October 12, 2026. That is Fall break for this track.</p>
          <p>We will not meet the week of November 23, 2026. That is Thanksgiving break for this track.</p>
        </Section>

        <Section title="19. Your choices">
          <p>You may update account info. Use <EmailMe />.</p>
          <p>You may cancel the subscription in the Stripe Customer Portal, or use Email me.</p>
          <p>You may opt out of marketing email with the unsubscribe link.</p>
          <p>We do not send marketing texts.</p>
          <p>California and similar laws: you may ask to know, delete, or correct personal information, and to opt out of sale or share.</p>
          <p>We do not sell for money.</p>
          <p>
            For a privacy request, use <EmailMe /> and put Privacy Request in the subject. We will verify and
            respond as required.
          </p>
          <p>EEA and UK: access, correction, erasure, restriction, portability, and objection where those rights apply.</p>
          <p>We may need to confirm that you are the account holder before we change or delete data.</p>
          <p>Some records, like tax records, stay for the time in the retention section even after a delete request, if the law says so.</p>
        </Section>

        <Section title="20. International transfers">
          <p>We may process data in the United States.</p>
          <p>If you access from elsewhere, you understand that processing happens in the U.S.</p>
          <p>We use safeguards the applicable law requires.</p>
          <p>This sentence is a draft for counsel. It is not a transfer opinion for every country.</p>
          <p>Your school being outside the U.S. does not move this product into that school&apos;s record system.</p>
        </Section>

        <Section title="21. Changes">
          <p>We may update this policy by posting a new version with a new effective date.</p>
          <p>Material changes may also be emailed to account holders.</p>
          <p>The version date on this draft is the effective date shown at the top.</p>
          <p>Read the new version if we post one. The join flow can ask you to scroll it again when the version changes.</p>
        </Section>

        <Section title="22. Plain recap">
          <p>Who: {OPERATOR}.</p>
          <p>What: the student paid beta, not a school system, not a company pilot.</p>
          <p>Age: 18 or older. Not under 13.</p>
          <p>Email: school .edu when we require it.</p>
          <p>Price: only at checkout. The plan renews until you cancel.</p>
          <p>Cancel: Stripe Customer Portal, or Email me.</p>
          <p>Days: Tuesday and Thursday, or Monday and Wednesday.</p>
          <p>Hours: 9-10, 10-11, 1-2, 2-3, 6-7, or 7-8 ET. Preference only.</p>
          <p>Month 1: same city. Month 2: different cities. Month 3: follows what those two teach.</p>
          <p>Off weeks: week of October 12, 2026, and week of November 23, 2026.</p>
          <p>School endorsement: none.</p>
          <p>Card numbers: Stripe holds them. We do not store the full number.</p>
          <p>Sale for money: no.</p>
          <p>Unrelated products: no. Models that improve Doud, from how you use the product and a geometry index: yes, because you signed.</p>
          <p>This recap is still a draft for counsel, not a legal opinion.</p>
        </Section>

        <Section title="23. Contact">
          <p>
            Privacy questions: <EmailMe />.
          </p>
        </Section>
      </div>
    </article>
  );
}

export default function DoudCampusPrivacyPage() {
  return <DoudCampusPrivacyArticle />;
}
