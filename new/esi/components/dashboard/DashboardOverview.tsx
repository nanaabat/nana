import Link from "next/link";
import type { DashboardUsageSnapshot } from "@/lib/dashboard/model-usage";
import type { SubscriptionSummary } from "@/types/billing";

type Props = {
  usage: DashboardUsageSnapshot;
  subscription: SubscriptionSummary | null;
};

/** Cursor-style Overview: plan, model usage bars, short getting-started. */
export function DashboardOverview({ usage, subscription }: Props) {
  const caps = usage.caps;
  const status = subscription?.status ?? null;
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
        <h1 className="esi-dash__title">Overview</h1>
      </header>

      <section className="esi-dash__grid">
        <article className="esi-dash__card">
          <p className="esi-dash__card-kicker">Current plan</p>
          <h2 className="esi-dash__card-title">{usage.planLabel}</h2>
          <p className="esi-dash__card-body">
            {status === "active" || status === "trialing"
              ? renew
                ? `Renews ${renew}.`
                : "Active."
              : "No paid plan yet."}
          </p>
          <div className="esi-dash__card-actions">
            <Link href="/account/plan" className="esi-dash__btn">
              Adjust plan
            </Link>
            <Link href="/account/usage" className="esi-dash__link">
              Usage
            </Link>
          </div>
        </article>

        <article className="esi-dash__card">
          <p className="esi-dash__card-kicker">Included this month</p>
          <h2 className="esi-dash__card-title">Model limits</h2>
          {caps ? (
            <ul className="esi-dash__bars">
              <li>
                <div className="esi-dash__bar-row">
                  <span>Lands</span>
                  <span>
                    {usage.used.lands ?? "—"} / {caps.monthly_land_count ?? "∞"}
                  </span>
                </div>
                <div className="esi-dash__bar" aria-hidden>
                  <span
                    className="esi-dash__bar-fill"
                    style={{ width: usage.used.lands != null && caps.monthly_land_count ? `${Math.min(100, (usage.used.lands / caps.monthly_land_count) * 100)}%` : "0%" }}
                  />
                </div>
              </li>
              <li>
                <div className="esi-dash__bar-row">
                  <span>Suggests</span>
                  <span>
                    {usage.used.suggests ?? "—"} / {caps.monthly_suggest_calls ?? "∞"}
                  </span>
                </div>
                <div className="esi-dash__bar" aria-hidden>
                  <span className="esi-dash__bar-fill" style={{ width: "0%" }} />
                </div>
              </li>
              <li>
                <div className="esi-dash__bar-row">
                  <span>Explores</span>
                  <span>
                    {usage.used.explores ?? "—"} / {caps.monthly_explore_creates ?? "∞"}
                  </span>
                </div>
                <div className="esi-dash__bar" aria-hidden>
                  <span className="esi-dash__bar-fill" style={{ width: "0%" }} />
                </div>
              </li>
            </ul>
          ) : (
            <p className="esi-dash__card-body">Limits unlock with Pro Beta and up.</p>
          )}
          <p className="esi-dash__note">Metering rolls out next. Bars show your plan caps.</p>
        </article>
      </section>

      <section className="esi-dash__card esi-dash__card--wide">
        <p className="esi-dash__card-kicker">Models</p>
        <ul className="esi-dash__models">
          {usage.models.map((m) => (
            <li key={m.id} className="esi-dash__model">
              <span className="esi-dash__model-name">{m.label}</span>
              <span className="esi-dash__model-hint">{m.hint}</span>
              <span className={`esi-dash__pill${m.status === "soon" ? " is-soon" : ""}`}>
                {m.status === "live" ? "Live" : "Soon"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="esi-dash__card esi-dash__card--wide">
        <p className="esi-dash__card-kicker">Getting started</p>
        <ol className="esi-dash__steps">
          <li>
            <Link href="/dood">Install Dood</Link>
            <span>CAD adapter</span>
          </li>
          <li>
            <Link href="/desk">Download Desk</Link>
            <span>Companion app</span>
          </li>
          <li>
            <Link href="/projects">Open a vault</Link>
            <span>Then Connect in CAD</span>
          </li>
          <li>
            <Link href="/studio">Open Chronicle</Link>
            <span>Time machine on the web</span>
          </li>
        </ol>
      </section>
    </div>
  );
}
