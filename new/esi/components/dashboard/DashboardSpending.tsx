"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatMnems, mnemBarPercent } from "@/lib/billing/mnem-allowance";
import type { DashboardUsageSnapshot } from "@/lib/dashboard/model-usage-types";
import type { SubscriptionSummary } from "@/types/billing";

type Props = {
  usage: DashboardUsageSnapshot;
  subscription: SubscriptionSummary | null;
};

type OnDemandLimit = "disabled" | "10" | "25" | "50" | "100" | "unlimited";
const ON_DEMAND_KEY = "esi.mnems.onDemandLimit";

export function DashboardSpending({ usage, subscription }: Props) {
  const { mnems, upgrade } = usage;
  const [onDemand, setOnDemand] = useState<OnDemandLimit>("disabled");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(ON_DEMAND_KEY) as OnDemandLimit | null;
      if (
        raw === "disabled" ||
        raw === "10" ||
        raw === "25" ||
        raw === "50" ||
        raw === "100" ||
        raw === "unlimited"
      ) {
        setOnDemand(raw);
      }
    } catch {
      /* ignore */
    }
  }, []);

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
  const onDemandOn = onDemand !== "disabled";
  const echoPct = mnemBarPercent(mnems.echoUsed, mnems.echoIncluded);
  const orwdPct = mnemBarPercent(mnems.orwdUsed, mnems.orwdIncluded);

  function saveOnDemand() {
    try {
      window.localStorage.setItem(ON_DEMAND_KEY, onDemand);
    } catch {
      /* ignore */
    }
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1600);
  }

  return (
    <div className="esi-dash esi-dash--spending">
      <header className="esi-dash__head">
        <h1 className="esi-dash__title">Spending</h1>
        <p className="esi-dash__lede">
          Plan and included Mnems. Pool storage stays behind the scenes.
        </p>
      </header>

      <section className="esi-dash__grid">
        <article className="esi-dash__card">
          <p className="esi-dash__card-kicker">Current plan</p>
          <h2 className="esi-dash__card-title">
            {usage.planLabel}
            {price ? ` ${price}` : ""}
          </h2>
          <p className="esi-dash__card-body">
            {mnems.unlimited
              ? "Unlimited Mnems; usage still recorded."
              : renew
                ? `Resets ${renew}.`
                : "No cycle yet."}
          </p>
          <Link href="/account/plan" className="esi-dash__btn">
            Adjust plan
          </Link>
        </article>

        {upgrade ? (
          <article className="esi-dash__card">
            <p className="esi-dash__card-kicker">Upgrade</p>
            <h2 className="esi-dash__card-title">
              {upgrade.label} ${upgrade.priceUsd.toFixed(2)}/mo
            </h2>
            <p className="esi-dash__card-body">More Echo and Orwrd Mnems.</p>
            <Link href={upgrade.href} className="esi-dash__btn esi-dash__btn--accent">
              Upgrade
            </Link>
          </article>
        ) : (
          <article className="esi-dash__card">
            <p className="esi-dash__card-kicker">Plan</p>
            <h2 className="esi-dash__card-title">
              {mnems.unlimited ? "Staff" : "Top individual tier"}
            </h2>
            <p className="esi-dash__card-body">
              {mnems.unlimited
                ? "No upgrade required. Mnem burns still record."
                : "Highest individual Mnem plan."}
            </p>
          </article>
        )}
      </section>

      <section className="esi-dash__card esi-dash__card--wide">
        <div className="esi-dash__card-head-row">
          <h2 className="esi-dash__card-title">Included in {usage.planLabel}</h2>
          {mnems.unlimited ? <span className="esi-dash__pill">Unlimited · recorded</span> : null}
          {mnems.freeFinishActive && !mnems.unlimited ? (
            <span className="esi-dash__pill is-warn">Free-finish Mnems</span>
          ) : null}
        </div>
        <ul className="esi-dash__bars">
          <li>
            <div className="esi-dash__bar-row">
              <span>Echo Mnems</span>
              <span>
                {mnems.unlimited
                  ? `${formatMnems(mnems.echoUsed)} recorded · ∞`
                  : `${echoPct}% used · ${formatMnems(mnems.echoIncluded ?? 0)}/mo`}
              </span>
            </div>
            <div className="esi-dash__bar" aria-hidden>
              <span
                className={`esi-dash__bar-fill${echoPct >= 80 ? " is-warn" : ""}`}
                style={{ width: mnems.unlimited ? "0%" : `${echoPct}%` }}
              />
            </div>
            <p className="esi-dash__bar-note">Exact materialize. Capture and scrub stay with the seat.</p>
          </li>
          <li>
            <div className="esi-dash__bar-row">
              <span>Orwrd Mnems</span>
              <span>
                {mnems.unlimited
                  ? `${formatMnems(mnems.orwdUsed)} recorded · ∞`
                  : `${orwdPct}% used · ${formatMnems(mnems.orwdIncluded ?? 0)}/mo`}
              </span>
            </div>
            <div className="esi-dash__bar" aria-hidden>
              <span
                className={`esi-dash__bar-fill${orwdPct >= 80 ? " is-warn" : ""}`}
                style={{ width: mnems.unlimited ? "0%" : `${orwdPct}%` }}
              />
            </div>
            <p className="esi-dash__bar-note">
              Suggest and branch. Additional usage can use on-demand spend.
            </p>
          </li>
        </ul>
      </section>

      <section className="esi-dash__card esi-dash__card--wide">
        <div className="esi-dash__card-head-row">
          <div>
            <h2 className="esi-dash__card-title">On-demand spending</h2>
            <p className="esi-dash__card-body">
              Mostly Orwrd Mnems after included limits. Set a fixed monthly amount or unlimited.
            </p>
          </div>
          <span className={`esi-dash__pill${onDemandOn ? "" : " is-soon"}`}>
            {onDemandOn ? "On" : "Disabled"}
          </span>
        </div>
        <div className="esi-dash__ondemand">
          <label className="esi-dash__ondemand-field">
            <span>Monthly limit</span>
            <select
              className="esi-dash__select"
              value={onDemand}
              onChange={(e) => setOnDemand(e.target.value as OnDemandLimit)}
            >
              <option value="disabled">Disabled</option>
              <option value="10">$10</option>
              <option value="25">$25</option>
              <option value="50">$50</option>
              <option value="100">$100</option>
              <option value="unlimited">Unlimited</option>
            </select>
          </label>
          <button type="button" className="esi-dash__btn esi-dash__btn--accent" onClick={saveOnDemand}>
            {saved ? "Saved" : "Save"}
          </button>
        </div>
      </section>
    </div>
  );
}
