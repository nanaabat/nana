import Link from "next/link";
import type { DashboardUsageSnapshot } from "@/lib/dashboard/model-usage";
import type { SubscriptionSummary } from "@/types/billing";

type Props = {
  usage: DashboardUsageSnapshot;
  subscription: SubscriptionSummary | null;
};

/** Spending: plan spend + on-demand placeholder (Cursor-shaped). */
export function DashboardSpending({ usage, subscription }: Props) {
  const renew =
    subscription?.current_period_end != null
      ? new Date(subscription.current_period_end).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null;

  return (
    <div className="esi-dash">
      <header className="esi-dash__head">
        <h1 className="esi-dash__title">Spending</h1>
        <p className="esi-dash__lede">Plan and limits for this account.</p>
      </header>

      <section className="esi-dash__grid">
        <article className="esi-dash__card">
          <p className="esi-dash__card-kicker">Current plan</p>
          <h2 className="esi-dash__card-title">{usage.planLabel}</h2>
          <p className="esi-dash__card-body">{renew ? `Resets ${renew}.` : "No cycle yet."}</p>
          <Link href="/account/plan" className="esi-dash__btn">
            Adjust plan
          </Link>
        </article>

        <article className="esi-dash__card">
          <p className="esi-dash__card-kicker">Upgrade</p>
          <h2 className="esi-dash__card-title">Pro+</h2>
          <p className="esi-dash__card-body">Higher Lands and Suggests.</p>
          <Link href="/account/plan" className="esi-dash__btn esi-dash__btn--accent">
            Upgrade
          </Link>
        </article>
      </section>

      <section className="esi-dash__card esi-dash__card--wide">
        <h2 className="esi-dash__card-title">Included in {usage.planLabel}</h2>
        {usage.caps ? (
          <ul className="esi-dash__bars">
            <li>
              <div className="esi-dash__bar-row">
                <span>Lands</span>
                <span>0% used · {usage.caps.monthly_land_count}/mo</span>
              </div>
              <div className="esi-dash__bar" aria-hidden>
                <span className="esi-dash__bar-fill" style={{ width: "0%" }} />
              </div>
            </li>
            <li>
              <div className="esi-dash__bar-row">
                <span>Suggests</span>
                <span>0% used · {usage.caps.monthly_suggest_calls}/mo</span>
              </div>
              <div className="esi-dash__bar" aria-hidden>
                <span className="esi-dash__bar-fill" style={{ width: "0%" }} />
              </div>
            </li>
            <li>
              <div className="esi-dash__bar-row">
                <span>Explores</span>
                <span>0% used · {usage.caps.monthly_explore_creates}/mo</span>
              </div>
              <div className="esi-dash__bar" aria-hidden>
                <span className="esi-dash__bar-fill" style={{ width: "0%" }} />
              </div>
            </li>
          </ul>
        ) : (
          <p className="esi-dash__card-body">Model caps unlock on Pro Beta and up.</p>
        )}
      </section>

      <section className="esi-dash__card esi-dash__card--wide">
        <div className="esi-dash__card-head-row">
          <div>
            <h2 className="esi-dash__card-title">On-demand</h2>
            <p className="esi-dash__card-body">Extra usage beyond included caps. Coming soon.</p>
          </div>
          <span className="esi-dash__pill is-soon">Disabled</span>
        </div>
      </section>
    </div>
  );
}
