import type { Metadata } from "next";
import Link from "next/link";
import { DOUD_CAMPUS_STUDENT_PRICE_USD, DOUD_CAMPUS_TERMS } from "@/lib/doud-campus/program";

export const metadata: Metadata = {
  title: "Doud Campus Beta Terms | Esi",
  description: "Terms for the public Doud Campus student beta. .edu students only. No invite key.",
};

export default function DoudCampusBetaTermsPage() {
  const price = DOUD_CAMPUS_STUDENT_PRICE_USD.toFixed(2);
  return (
    <article className="esi-legal-article">
      <header className="esi-careers-role__header">
        <h1 className="esi-careers-role__title">{DOUD_CAMPUS_TERMS.title}</h1>
        <p className="esi-careers-role__meta">Last updated: {DOUD_CAMPUS_TERMS.lastUpdated}</p>
      </header>
      <div className="esi-careers-role__prose">
        <p>
          These terms cover the public Doud Campus student beta offered by Aba, Inc, doing business as Esi.
          They sit on top of the <Link href="/legal/terms">Terms of Service</Link> and{" "}
          <Link href="/legal/privacy">Privacy Policy</Link>. This beta does not use an invite key. The
          invite-only Beta Program Agreement does not apply here. Where the Terms say product access is
          invite-only, Doud Campus is the exception for students who join with a .edu email.
        </p>
        <p>
          This page is the program&apos;s own terms. It is not a promise that a school, a court, or a lawyer
          has approved it.
        </p>

        <section>
          <h2>Who can join</h2>
          <p>
            You must be 18 or older and able to sign a contract. You must join with a .edu email and then
            sign up with Google using that same .edu account. Personal email is not eligible. This path is
            the student program only: Student Beta access at ${price} per month. Other Esi prices, including
            any $33.99 plan, are not this program and are not offered here.
          </p>
          <p>
            We do not ask for a student ID, grades, financial aid, or a school login. Choosing a school from
            the list does not mean that school runs, sponsors, or endorses Doud or Esi. We may refuse a
            signup that does not match the school you picked.
          </p>
        </section>

        <section>
          <h2>What the beta is</h2>
          <p>
            Doud Campus is pre-release software. It can break, change, lose files, or stop. It is not a
            backup and not the copy you should trust for a class, critique, thesis, or deadline. Keep your
            own CAD saves. Esi is not responsible for a missed class, a lost file, or a grade.
          </p>
          <p>
            Home Block, Open Block, and New Block are program phases. A cohort of 14 to 20 people is a
            target, not a promise. &quot;Shows up soon&quot; and &quot;date and time will come up soon&quot;
            are status lines, not a deadline. Fall break week and Thanksgiving week are planned meeting
            weeks, and a session can still be canceled.
          </p>
        </section>

        <section>
          <h2>What ${price} buys</h2>
          <p>
            The monthly fee is access to this student beta for that billing period. It does not buy a named
            classmate, a guaranteed group, a seat the same day, or a fixed Welcome Douds time. You can cancel
            future months. A charge that already started covers that period. If we take payment and never
            open the beta for you, you can ask for that charge back. If we end the beta, future charges stop.
          </p>
        </section>

        <section>
          <h2>Your work and the group chat</h2>
          <p>
            You keep ownership of your designs. You give Esi permission to store them and show them inside
            the product and your cohort so the beta can run. Feedback you send us can be used to improve the
            product without paying you. You may talk about the product. You may not publish another
            student&apos;s files or messages.
          </p>
          <p>
            Group chat, when it opens, is visible to that cohort and to Esi staff. Other members can see
            your name and username. They do not see your phone, email, or payment. No harassment. We can
            remove you from the group and the chat.
          </p>
        </section>

        <section>
          <h2>Privacy</h2>
          <p>
            We collect your name, .edu email, phone, school, level, major, software, optional Instagram, X,
            and TikTok handles, meeting preference, chat, and payment through the card processor. Social
            handles are not a login to those apps. We do not sell this information. We do not send it to
            your school as an education record.
          </p>
        </section>

        <section>
          <h2>Liability</h2>
          <p>
            The service is provided as is and as available, without warranties, as stated in the Terms of
            Service. To the maximum extent permitted by law, Esi is not liable for indirect or consequential
            damages, or for lost work. Our total liability for a claim is limited to the amount you paid us
            in the twelve months before the claim, or $100 if you paid nothing. You cover claims that come
            from your content or your misuse.
          </p>
          <p>Questions: support@esi.design.</p>
        </section>
      </div>
    </article>
  );
}
