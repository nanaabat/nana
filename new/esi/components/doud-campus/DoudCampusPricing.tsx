import Link from "next/link";
import { DOUD_CAMPUS_CHECKOUT_PATH, DOUD_CAMPUS_PLANS } from "@/lib/doud-campus/program";

const NOW = ["month", "term", "term_full"] as const;
const LATER = ["year"] as const;

export function DoudCampusPricing({ canceled }: { canceled?: boolean }) {
  const now = DOUD_CAMPUS_PLANS.filter((plan) => (NOW as readonly string[]).includes(plan.id));
  const later = DOUD_CAMPUS_PLANS.filter((plan) => (LATER as readonly string[]).includes(plan.id));

  return (
    <section className="esi-doud-campus-step esi-doud-campus-step--plans" aria-labelledby="campus-price-title">
      <p className="esi-doud-campus__kicker">Doud Campus</p>
      <h1 id="campus-price-title" className="esi-doud-campus-step__title">
        Pay on Stripe
      </h1>
      <p className="esi-doud-campus-step__lede">
        Student payment is $11.11 a month. Doud Campus is $33.33 for 3 months, or $30 when those 3 months are paid in full.
      </p>
      {canceled ? (
        <p className="esi-doud-campus__note" role="status">
          Payment was not completed. Pick a charge when you are ready.
        </p>
      ) : null}
      <ul className="esi-doud-campus-plans">
        {now.map((plan) => (
          <li key={plan.id}>
            <Link href={`${DOUD_CAMPUS_CHECKOUT_PATH}?plan=${plan.id}`}>
              <strong>{plan.title}</strong>
              <span>{plan.body}</span>
            </Link>
          </li>
        ))}
      </ul>
      <h2 className="esi-doud-campus-step__continue">Continue for a year</h2>
      <p className="esi-doud-campus-step__lede">
        After the 3-month campus charge, a year is that $30 block plus 9 months at $10.
      </p>
      <ul className="esi-doud-campus-plans">
        {later.map((plan) => (
          <li key={plan.id}>
            <Link href={`${DOUD_CAMPUS_CHECKOUT_PATH}?plan=${plan.id}`}>
              <strong>{plan.title}</strong>
              <span>{plan.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
