import Link from "next/link";
import type { DashboardUsageSnapshot } from "@/lib/dashboard/model-usage";

type Props = { usage: DashboardUsageSnapshot };

/** Models usage: Lands / Suggests / Explores. Not tokens. */
export function DashboardUsage({ usage }: Props) {
  const caps = usage.caps;

  return (
    <div className="esi-dash">
      <header className="esi-dash__head">
        <h1 className="esi-dash__title">Usage</h1>
        <p className="esi-dash__lede">Model limits for {usage.planLabel}. Metering comes next.</p>
      </header>

      <section className="esi-dash__grid esi-dash__grid--3">
        <article className="esi-dash__stat">
          <p className="esi-dash__card-kicker">Lands</p>
          <p className="esi-dash__stat-value">
            {usage.used.lands ?? "—"}
            <span> / {caps?.monthly_land_count ?? "∞"}</span>
          </p>
        </article>
        <article className="esi-dash__stat">
          <p className="esi-dash__card-kicker">Suggests</p>
          <p className="esi-dash__stat-value">
            {usage.used.suggests ?? "—"}
            <span> / {caps?.monthly_suggest_calls ?? "∞"}</span>
          </p>
        </article>
        <article className="esi-dash__stat">
          <p className="esi-dash__card-kicker">Explores</p>
          <p className="esi-dash__stat-value">
            {usage.used.explores ?? "—"}
            <span> / {caps?.monthly_explore_creates ?? "∞"}</span>
          </p>
        </article>
      </section>

      <section className="esi-dash__card esi-dash__card--wide">
        <div className="esi-dash__card-head-row">
          <h2 className="esi-dash__card-title">Models</h2>
          <Link href="/echo" className="esi-dash__link">
            Open Models
          </Link>
        </div>
        <table className="esi-dash__table">
          <thead>
            <tr>
              <th>Model</th>
              <th>Status</th>
              <th>Note</th>
            </tr>
          </thead>
          <tbody>
            {usage.models.map((m) => (
              <tr key={m.id}>
                <td>{m.label}</td>
                <td>{m.status === "live" ? "Live" : "Coming soon"}</td>
                <td>{m.hint}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="esi-dash__note">
        We track Lands, Suggests, and Explores (not tokens). Counts appear when metering ships.
      </p>
    </div>
  );
}
