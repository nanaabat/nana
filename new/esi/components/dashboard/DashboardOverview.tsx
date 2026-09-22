import Link from "next/link";
import { formatMnems, mnemBarPercent } from "@/lib/billing/mnem-allowance";
import type { DashboardUsageSnapshot } from "@/lib/dashboard/model-usage-types";
import type { SubscriptionSummary } from "@/types/billing";

type Props = {
  usage: DashboardUsageSnapshot;
  subscription: SubscriptionSummary | null;
};

export function DashboardOverview({ usage, subscription }: Props) {
  const { mnems } = usage;
  const status = subscription?.status ?? null;
  const renew =
    subscription?.current_period_end != null
      ? new Date(subscription.current_period_end).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : null;
  const price =
    usage.planPriceUsd != null && usage.planPriceUsd > 0
      ? `$${usage.planPriceUsd.toFixed(2)}/mo`
      : null;
  const echoPct = mnemBarPercent(mnems.echoUsed, mnems.echoIncluded);
  const orwdPct = mnemBarPercent(mnems.orwdUsed, mnems.orwdIncluded);

  return (
    <div className="esi-dash">
      <header className="esi-dash__head">
        <h1 className="esi-dash__title">Overview</h1>
      </header>
      <section className="esi-dash__grid">
        <article className="esi-dash__card">
          <p className="esi-dash__card-kicker">Current plan</p>
          <h2 className="esi-dash__card-title">
            {usage.planLabel}
            {price ? ` ${price}` : ""}
          </h2>
          <p className="esi-dash__card-body">
            {status === "active" || status === "trialing"
              ? renew
                ? `Renews ${renew}.`
                : "Active."
              : mnems.unlimited
                ? "Staff seat. Mnems still recorded."
                : "No paid plan yet."}
          </p>
          <div className="esi-dash__card-actions">
            <Link href="/account/plan" className="esi-dash__btn">
              Adjust plan
            </Link>
            <Link href="/account/usage" className="esi-dash__link">
              Usage
            </Link>
            <Link href="/account/spending" className="esi-dash__link">
              Spending
            </Link>
          </div>
        </article>
        <article className="esi-dash__card">
          <p className="esi-dash__card-kicker">Included this month</p>
          <h2 className="esi-dash__card-title">Mnems</h2>
          <ul className="esi-dash__bars">
            <li>
              <div className="esi-dash__bar-row">
                <span>Echo</span>
                <span>
                  {formatMnems(mnems.echoUsed)} /{" "}
                  {mnems.unlimited || mnems.echoIncluded == null ? "∞" : formatMnems(mnems.echoIncluded)}
                </span>
              </div>
              <div className="esi-dash__bar" aria-hidden>
                <span
                  className={`esi-dash__bar-fill${echoPct >= 80 ? " is-warn" : ""}`}
                  style={{ width: mnems.unlimited ? "0%" : `${echoPct}%` }}
                />
              </div>
            </li>
            <li>
              <div className="esi-dash__bar-row">
                <span>Orwrd</span>
                <span>
                  {formatMnems(mnems.orwdUsed)} /{" "}
                  {mnems.unlimited || mnems.orwdIncluded == null ? "∞" : formatMnems(mnems.orwdIncluded)}
                </span>
              </div>
              <div className="esi-dash__bar" aria-hidden>
                <span
                  className={`esi-dash__bar-fill${orwdPct >= 80 ? " is-warn" : ""}`}
                  style={{ width: mnems.unlimited ? "0%" : `${orwdPct}%` }}
                />
              </div>
            </li>
          </ul>
          <p className="esi-dash__note">Work burns Mnems. Capture and scrub stay free.</p>
        </article>
      </section>
    </div>
  );
}
