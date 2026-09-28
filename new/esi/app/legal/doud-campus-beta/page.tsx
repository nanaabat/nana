import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { DOUD_CAMPUS_PRIVACY, DOUD_CAMPUS_SUPPORT_EMAIL, DOUD_CAMPUS_TERMS } from "@/lib/doud-campus/program";

export const metadata: Metadata = {
  title: "Doud Campus Terms | Esi",
  description: "Terms for the Doud Campus student track. Independent of your school. Price is shown at checkout.",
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

export function DoudCampusTermsArticle() {
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">Terms of Service: Doud Campus</h1>
        <p className="esi-careers-role__meta">
          Effective {DOUD_CAMPUS_TERMS.lastUpdated}. Operator: {OPERATOR} (&quot;Aba,&quot; &quot;we,&quot; &quot;us&quot;).
          This page is a draft for counsel. It is not a legal opinion. A lawyer should review it before the
          first charge.
        </p>
      </header>
      <div className="esi-careers-role__prose">
        <p>
          These terms cover Doud Campus, the student track at tryesi.com/joindoudcampus. They sit with the{" "}
          <Link href={DOUD_CAMPUS_PRIVACY.href}>Doud Campus Privacy Policy</Link>. The Stripe merchant name
          must match {OPERATOR}.
        </p>
        <p>
          Read slowly. The words are short on purpose. The rules are still real. If a line is hard, read the
          next line. It says the same rule in a smaller way.
        </p>
        <p>
          This text is long so you can see each rule on its own. Scroll until you reach the end marker. The
          agree box on the join page stays off until you do that for Terms and again for Privacy.
        </p>

        <Section title="1. How to read these words">
          <p>A student is a person in school who joins this track.</p>
          <p>A crew is the small group you meet with live.</p>
          <p>A cohort is that group for a month.</p>
          <p>A preference is a wish. It is not a promise that we will use that exact slot.</p>
          <p>Checkout is the Stripe page that shows the price before you pay.</p>
          <p>The Stripe Customer Portal is the Stripe page where you can cancel.</p>
          <p>ET means US Eastern Time.</p>
          <p>A school email means an address that ends in .edu.</p>
          <p>We means {OPERATOR}.</p>
          <p>You means the person who joins, pays, or uses Doud Campus.</p>
        </Section>

        <Section title="2. This is a draft">
          <p>These Terms are a draft for counsel.</p>
          <p>They are not a legal opinion.</p>
          <p>They are not advice to you about your own case.</p>
          <p>A licensed lawyer should review them before the first charge.</p>
          <p>If a later signed paper conflicts with this draft, the later signed paper controls, if the law allows that.</p>
          <p>Until then, this posted draft is the student-track rule set we ask you to read.</p>
        </Section>

        <Section title="3. You agree if you join">
          <p>You agree to these Terms and the Privacy Policy if you do any of these things.</p>
          <p>You create an account.</p>
          <p>You continue with Google.</p>
          <p>You check the box that says you agree.</p>
          <p>You use Doud Campus.</p>
          <p>If you do not agree, do not use the service.</p>
          <p>Do not pay if you do not agree.</p>
          <p>Close the page if you do not agree.</p>
          <p>The agree box is not a trick. You must open Terms. You must scroll to the end. You must open Privacy. You must scroll to the end. Then you may tick the boxes.</p>
          <p>Scrolling is how we know you had a chance to see the last lines, including contact and the break weeks.</p>
        </Section>

        <Section title="4. You must be 18">
          <p>Doud Campus is for students who are 18 or older.</p>
          <p>By joining, you say that you are at least 18.</p>
          <p>We do not knowingly enroll anyone under 18.</p>
          <p>If we learn an account is under 18, we delete it.</p>
          <p>Do not join for a younger friend.</p>
          <p>Do not type a false age.</p>
          <p>A parent cannot tick the box for a child under 18 on this student track.</p>
          <p>This rule is about age. It is not a school rule. It is our rule.</p>
          <p>If you turn 18 later, you may apply then. You may not start early.</p>
          <p>We may ask you to confirm your age again if a report says the account is too young.</p>
        </Section>

        <Section title="5. Use a school email">
          <p>You must give true information.</p>
          <p>That includes your name, your school, how to reach you, the tools you use, and when you can meet.</p>
          <p>We may require a school email. That address ends in .edu.</p>
          <p>The join form shows .edu beside the field. Type the part before .edu. We keep the .edu ending.</p>
          <p>A personal email is not enough for this track when we require .edu.</p>
          <p>Do not use a friend&apos;s school email.</p>
          <p>Do not use a school email you are not allowed to use.</p>
          <p>You are responsible for your account.</p>
          <p>You are responsible for what happens under your login.</p>
          <p>Do not share your login.</p>
          <p>If you lose access to the .edu address, use Email me so we can talk about the account. The link is <EmailMe />.</p>
          <p>A school email does not make your school a party to these Terms.</p>
        </Section>

        <Section title="6. What Doud Campus is">
          <p>Doud Campus is an independent student beta.</p>
          <p>Crews meet live while you make.</p>
          <p>The crews can mix people from more than one school.</p>
          <p>Doud is a voice sketch buddy and a versioning layer.</p>
          <p>Rhino comes first, with Illustrator.</p>
          <p>More tools may follow. We do not promise a date for them.</p>
          <p>You meet on a day pair you prefer, if we can place you.</p>
          <p>The day pairs are Tuesday and Thursday, or Monday and Wednesday.</p>
          <p>You also pick a time block. The blocks are listed below. They are wishes, not a locked seat.</p>
          <p>The point of the beta is to make with other students and to keep versions of the work.</p>
          <p>It is not a class for credit.</p>
          <p>It is not a grade.</p>
          <p>It is not a diploma.</p>
          <p>It is not a job.</p>
        </Section>

        <Section title="7. Your school does not run this">
          <p>Doud Campus is not affiliated with any school.</p>
          <p>It is not sponsored by any school.</p>
          <p>It is not endorsed by any school, college, or university.</p>
          <p>That includes your school.</p>
          <p>A school email does not make this an official campus offering.</p>
          <p>Picking your school on the form does not make this official.</p>
          <p>We do not speak for your dean, your department, or your teachers.</p>
          <p>Do not tell other people that your school runs Doud Campus.</p>
          <p>Do not put a school logo on this product as if the school approved it.</p>
          <p>If a teacher mentions the product, that still does not make the school a sponsor.</p>
          <p>This &quot;not endorsed&quot; rule lives in these legal documents. It is part of the Terms and the Privacy Policy.</p>
        </Section>

        <Section title="8. Student track, not a company pilot">
          <p>This path is the student track only.</p>
          <p>It is not a company pilot.</p>
          <p>It is not a team pilot.</p>
          <p>Company pilots are a separate offer.</p>
          <p>Do not use this join page to buy a company plan.</p>
          <p>Do not ask us to invoice your employer through this student checkout.</p>
          <p>If a company wants a pilot, that is a different talk, not this form.</p>
          <p>The student rules in this document stay the student rules.</p>
          <p>A company email that does not end in .edu does not switch this track into a company pilot.</p>
        </Section>

        <Section title="9. This is a beta">
          <p>Features may change.</p>
          <p>Features may break.</p>
          <p>Features may pause.</p>
          <p>Features may end.</p>
          <p>Work may be interrupted.</p>
          <p>Files may be incomplete.</p>
          <p>History may be lost.</p>
          <p>Keep your own backups.</p>
          <p>Do not keep your only copy inside the beta.</p>
          <p>We provide the service as is during beta.</p>
          <p>As is means we do not promise it will be perfect.</p>
          <p>As available means it may be down sometimes.</p>
          <p>A beta can feel rough. That is part of this offer.</p>
          <p>You still pay the student plan if you join the paid track. The beta label does not make the plan free.</p>
        </Section>

        <Section title="10. The plan is paid">
          <p>Doud Campus is a paid student plan.</p>
          <p>The join page does not show a dollar amount.</p>
          <p>Price is shown at checkout.</p>
          <p>The billing period is shown at checkout.</p>
          <p>Renewal terms are shown at checkout.</p>
          <p>You see those facts before you are charged.</p>
          <p>Do not expect the join page to name the price.</p>
          <p>If checkout does not show a price, do not guess. Stop and do not pay.</p>
          <p>The Stripe merchant name must match {OPERATOR}.</p>
          <p>If the merchant name does not match, do not pay. Use <EmailMe />.</p>
        </Section>

        <Section title="11. It renews until you cancel">
          <p>The subscription auto-renews.</p>
          <p>It renews at the then-current student price.</p>
          <p>It renews unless you cancel before the renewal date.</p>
          <p>You authorize us and Stripe to charge your payment method again and again.</p>
          <p>The charge is recurring. It is not a one-time gift.</p>
          <p>A new price, if we change it, is the then-current student price shown for that renewal.</p>
          <p>We may email you about a material change, as the changes section says.</p>
          <p>If you do not want another charge, cancel before the renewal date.</p>
          <p>Waiting until the day after renewal is late for that period.</p>
        </Section>

        <Section title="12. How to cancel">
          <p>You may cancel anytime in the Stripe Customer Portal.</p>
          <p>You may also cancel by using <EmailMe />.</p>
          <p>Cancellation stops future renewals.</p>
          <p>Cancellation does not automatically refund the current period.</p>
          <p>A refund of the current period happens only if the law requires it, or if the next section applies.</p>
          <p>Cancel in the portal if you can. That is the direct switch.</p>
          <p>If the portal fails, use Email me. Do not send a card number in that mail.</p>
          <p>We do not ask you to cancel by posting in public or by telling only your crew.</p>
        </Section>

        <Section title="13. Refunds">
          <p>No refunds or credits for a partial billing period, except where the law requires them.</p>
          <p>We may refund a first charge within 7 days of the initial payment.</p>
          <p>That first-charge refund is only if you cancel and you have not substantially used crew sessions.</p>
          <p>Substantially used means you joined the live crew work in a real way, not only that you opened the page.</p>
          <p>After those 7 days, do not expect a refund for the period you already started, unless the law says we must.</p>
          <p>This is not a promise of a refund in every case. It is a narrow first-charge rule.</p>
          <p>Taxes or processor marks on a receipt follow Stripe and the law.</p>
        </Section>

        <Section title="14. If a charge fails">
          <p>If a charge fails, we may suspend access until payment succeeds.</p>
          <p>Suspend means you may not use the paid part until the card works.</p>
          <p>We may retry the charge through Stripe.</p>
          <p>Update the card in Stripe if it expired.</p>
          <p>A failed charge is not the same as a cancel. You still need to cancel if you want renewals to stop.</p>
          <p>Access can return after a successful charge. We do not promise the same crew seat if the gap was long.</p>
        </Section>

        <Section title="15. Meeting days">
          <p>You choose a day pair as a preference.</p>
          <p>One pair is Tuesday and Thursday.</p>
          <p>The other pair is Monday and Wednesday.</p>
          <p>Those are the two pairs. We do not offer a weekend pair on this track.</p>
          <p>We do not offer a single-day plan on this form.</p>
          <p>You meet on the pair we confirm, if we place you.</p>
          <p>We email the meeting time after we place crews.</p>
          <p>Your pick on the form is the wish we read. The email is the placement.</p>
        </Section>

        <Section title="16. Meeting hours">
          <p>The time blocks are in ET.</p>
          <p>They are 9-10, 10-11, 1-2, 2-3, 6-7, and 7-8.</p>
          <p>9-10 means nine to ten in the morning ET.</p>
          <p>10-11 means ten to eleven in the morning ET.</p>
          <p>1-2 means one to two in the afternoon ET.</p>
          <p>2-3 means two to three in the afternoon ET.</p>
          <p>6-7 means six to seven in the evening ET.</p>
          <p>7-8 means seven to eight in the evening ET.</p>
          <p>Each block is one hour.</p>
          <p>We do not list other hours on this student track.</p>
          <p>If you live in another time zone, convert ET yourself. We still schedule in ET.</p>
        </Section>

        <Section title="17. Your time is a preference only">
          <p>The day pair is a preference only.</p>
          <p>The hour block is a preference only.</p>
          <p>We place crews.</p>
          <p>We email the meeting time.</p>
          <p>We may not give you the exact block you clicked.</p>
          <p>A full block can close.</p>
          <p>A small block can be merged with another wish.</p>
          <p>Preference only means you do not buy a reserved chair at that hour.</p>
          <p>If the emailed time does not work, tell us with <EmailMe /> before you rely on that seat.</p>
          <p>We still do not promise a new seat.</p>
        </Section>

        <Section title="18. Month 1, month 2, month 3">
          <p>First month, a cohort mixes people from the same city.</p>
          <p>Same city means we try to group students who named that city area.</p>
          <p>Second month, a cohort mixes people from different cities.</p>
          <p>Different cities means the group is not the same-city mix from month 1.</p>
          <p>Third month follows what those two months teach.</p>
          <p>Month 3 is not a fixed city rule written in advance.</p>
          <p>We learn from month 1 and month 2. Then month 3 follows that lesson.</p>
          <p>We do not guarantee a specific crew mix.</p>
          <p>We do not guarantee a specific size.</p>
          <p>We do not guarantee a specific school balance.</p>
          <p>You might meet people from your city first. You might meet people from other cities next. The third month can change based on those two.</p>
          <p>City here is the city area you give us. It is not a promise that every member lives on the same street.</p>
        </Section>

        <Section title="19. Weeks we will not meet">
          <p>We will not meet through Fall break, the week of October 12, 2026.</p>
          <p>We will not meet through Thanksgiving break, the week of November 23, 2026.</p>
          <p>Those two weeks are off.</p>
          <p>Do not expect a live crew session in the week of October 12, 2026.</p>
          <p>Do not expect a live crew session in the week of November 23, 2026.</p>
          <p>The rest of the term can still meet on the placed day pair and hour, subject to the other rules.</p>
          <p>A break week is not a refund by itself.</p>
          <p>A break week is a week with no meeting.</p>
          <p>If your school uses different break dates, these are still our off weeks for this track.</p>
          <p>We do not move these two weeks to match every campus calendar.</p>
          <p>Mark them now: week of October 12, 2026, and week of November 23, 2026.</p>
        </Section>

        <Section title="20. What we do not promise about the crew">
          <p>We do not promise you will like the group.</p>
          <p>We do not promise a certain number of people.</p>
          <p>We do not promise an equal count from each school.</p>
          <p>We do not promise a famous guest.</p>
          <p>We do not promise a job after the beta.</p>
          <p>We do not promise that your project will win a prize.</p>
          <p>We do not promise that every week will feel the same.</p>
          <p>Placement email is the notice of the time we could make. It is not a warranty.</p>
        </Section>

        <Section title="21. How you must act">
          <p>Do not harass others.</p>
          <p>Do not upload unlawful content.</p>
          <p>Do not upload content that infringes someone else&apos;s rights.</p>
          <p>Do not break the service.</p>
          <p>Do not scrape the service.</p>
          <p>Do not misuse other people&apos;s data.</p>
          <p>Do not lie about your identity.</p>
          <p>Do not lie about your school.</p>
          <p>Do not use the service for anything illegal.</p>
          <p>We may suspend or end accounts that violate these Terms.</p>
          <p>Be decent in the live session. Other students are there to make, not to be targeted.</p>
          <p>Do not record a crew mate in a secret way if they did not agree and the law would not allow it.</p>
        </Section>

        <Section title="22. Your work">
          <p>You keep ownership of what you create.</p>
          <p>You grant us a limited license to host it.</p>
          <p>You grant us a limited license to process it.</p>
          <p>You grant us a limited license to display it as needed to run Doud Campus.</p>
          <p>You grant us a limited license to back it up.</p>
          <p>That license covers versioning, crew features, and support.</p>
          <p>It is not a sale of your work to us.</p>
          <p>You say that you have the rights to what you upload.</p>
          <p>Do not upload a classmate&apos;s file if you do not have the right.</p>
          <p>Do not upload work that your school forbids you to share, if that duty applies to you.</p>
          <p>Our license ends when we no longer need the copy to run the service, except backups we delete on the schedule in the Privacy Policy, and except what the law makes us keep.</p>
        </Section>

        <Section title="23. AI and training">
          <p>Signing these Terms is the yes for how we learn from Doud Campus.</p>
          <p>Setup does not ask a second yes.</p>
          <p>We store how you use Doud and Esi so we can see Chronicle, vaults, and the other product experiences.</p>
          <p>We also keep an index of geometry you build: hashes, counts, commands, and vault refs.</p>
          <p>We may use that usage and that index to train models that improve Doud.</p>
          <p>Mesh bytes stay out of analytics events. The geometry itself stays in your vault.</p>
          <p>We do not sell this.</p>
          <p>We do not use your private voice or stored screenshots for that training.</p>
          <p>We do not use this to train general-purpose foundation models for unrelated products.</p>
          <p>This is not a promise that no vendor tool you choose on your own computer will train on files you send to that vendor.</p>
        </Section>

        <Section title="24. Google and Stripe">
          <p>Signup and login may use Google.</p>
          <p>Payments may use Stripe.</p>
          <p>Their terms also apply to their part.</p>
          <p>Their privacy policies also apply to their processing.</p>
          <p>We aim to request only the Google scopes needed to run the account.</p>
          <p>We do not store your full card number.</p>
          <p>Stripe handles the card.</p>
          <p>If Google or Stripe is down, login or pay may fail. That is not a promise that we will extend your week for free.</p>
        </Section>

        <Section title="25. Mail and phone">
          <p>We may email you about your account.</p>
          <p>We may email you about billing.</p>
          <p>We may email you about crew placement.</p>
          <p>We may email you about service changes.</p>
          <p>If you give a phone number, we use it for account recovery and crew logistics only.</p>
          <p>We do not send marketing texts.</p>
          <p>If we later offer optional marketing SMS, we will ask separately.</p>
          <p>That box will start unchecked.</p>
          <p>We will not make marketing SMS a condition of purchase.</p>
          <p>Service mail about a meeting or a failed card is not marketing.</p>
        </Section>

        <Section title="26. No warranty">
          <p>To the maximum extent allowed by law, the service is provided as is.</p>
          <p>It is provided as available.</p>
          <p>We give no warranties of any kind, whether express or implied, where the law lets us say that.</p>
          <p>That includes merchantability, fitness for a particular purpose, and non-infringement, where the law lets us exclude them.</p>
          <p>We do not warrant that the service will be uninterrupted.</p>
          <p>We do not warrant that it will be error-free.</p>
          <p>We do not warrant that your make will be preserved without loss.</p>
          <p>Some places do not allow a limit like this. In those places, the limit applies only as far as the law allows.</p>
          <p>This section is a draft for counsel. A lawyer may need to retune it for your state.</p>
        </Section>

        <Section title="27. How much we can owe">
          <p>To the maximum extent allowed by law, we and our affiliates will not be liable for indirect damages.</p>
          <p>The same for incidental, special, consequential, or punitive damages, where the law allows that limit.</p>
          <p>The same for lost profits, lost data, or lost goodwill, where the law allows that limit.</p>
          <p>Our total liability for a claim out of these Terms or the service will not exceed the amounts you paid us for Doud Campus in the twelve months before the claim.</p>
          <p>If you have paid nothing, that cap is $100, where the law allows a cap.</p>
          <p>Some places do not allow certain limits. In those places, our liability is limited to the fullest extent permitted.</p>
          <p>This cap is a draft for counsel. It is not a legal opinion about your claim.</p>
        </Section>

        <Section title="28. If a claim comes from you">
          <p>You will defend and indemnify us against claims that come from your content, where the law allows.</p>
          <p>The same if the claim comes from your misuse of the service.</p>
          <p>The same if the claim comes from your breach of these Terms.</p>
          <p>Indemnify means you cover the loss the claim causes us, to the extent the law allows.</p>
          <p>This is a draft sentence for counsel to confirm.</p>
          <p>It does not make you our insurer for our own separate misconduct.</p>
        </Section>

        <Section title="29. We may change or stop">
          <p>We may update these Terms by posting a new version.</p>
          <p>The new version will have a new effective date.</p>
          <p>Material changes for paid users may also be emailed.</p>
          <p>Continued use after the effective date means you accept the changes, where the law allows that.</p>
          <p>We may suspend or end the beta.</p>
          <p>We may suspend or end your access.</p>
          <p>If we discontinue the paid service, we will handle prepaid periods as the law requires, or as we reasonably announce.</p>
          <p>A new version does not silently erase the break weeks already stated for Fall 2026 and Thanksgiving 2026 unless the new version says so in plain words.</p>
        </Section>

        <Section title="30. Which law">
          <p>These Terms are governed by the laws of the Commonwealth of Massachusetts, USA.</p>
          <p>Conflict-of-law rules are excluded, as far as the law allows.</p>
          <p>Courts in Boston, Massachusetts have exclusive venue, except where that is prohibited for consumers.</p>
          <p>Counsel may later select another state for the entity. This line is a draft note, not a finished choice of a second state.</p>
          <p>If you are a consumer in a place that forbids this venue, the law of that place can limit this section.</p>
          <p>This section is for counsel to review. It is not a legal opinion.</p>
        </Section>

        <Section title="31. Questions you might still have">
          <p>Who runs this? {OPERATOR}.</p>
          <p>Is my school in the contract? No.</p>
          <p>Is this endorsed by my school? No.</p>
          <p>How old must I be? 18 or older.</p>
          <p>What email? A school email that ends in .edu when we require it.</p>
          <p>Where is the price? At checkout, not on the join page.</p>
          <p>Does it renew? Yes, until you cancel before the renewal date.</p>
          <p>How do I cancel? Stripe Customer Portal, or <EmailMe />.</p>
          <p>Which days? Tuesday and Thursday, or Monday and Wednesday.</p>
          <p>Which hours? 9-10, 10-11, 1-2, 2-3, 6-7, or 7-8 ET.</p>
          <p>Are those hours locked? No. They are preferences only.</p>
          <p>Month 1? Same city.</p>
          <p>Month 2? Different cities.</p>
          <p>Month 3? It follows what those two months teach.</p>
          <p>Fall break? We will not meet the week of October 12, 2026.</p>
          <p>Thanksgiving break? We will not meet the week of November 23, 2026.</p>
          <p>Is this a company pilot? No. This path is the student track.</p>
          <p>Should I keep backups? Yes.</p>
          <p>Who should review this draft? Licensed counsel, before the first charge.</p>
        </Section>

        <Section title="32. Contact">
          <p>
            Questions: <EmailMe />.
          </p>
        </Section>
      </div>
    </article>
  );
}

export default function DoudCampusBetaTermsPage() {
  return <DoudCampusTermsArticle />;
}
