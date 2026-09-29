"use client";

import { useState } from "react";
import { monthlyMnemCap, monthlyUsagePercent } from "@/lib/billing/billing-desk";
import { formatMnems, mnemBarPercent } from "@/lib/billing/mnem-allowance";
import type { OnDemandLimit } from "@/lib/billing/on-demand-spend";
import type { DashboardUsageSnapshot } from "@/lib/dashboard/model-usage-types";

type Props = {
  usage: DashboardUsageSnapshot;
};

export function DashboardSpending({ usage }: Props) {
  const { mnems } = usage;
  const [onDemand, setOnDemand] = useState<OnDemandLimit>(mnems.onDemandLimit);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const cap = {
    echoIncluded: mnems.echoIncluded,
    orwdIncluded: mnems.orwdIncluded,
    unlimited: mnems.unlimited,
  };
  const pool = monthlyMnemCap(cap);
  const echoPct = monthlyUsagePercent(cap, mnems.echoUsed);
  const orwdPct = monthlyUsagePercent(cap, mnems.orwdUsed);
  const echoWidth = mnemBarPercent(mnems.echoUsed, pool);
  const orwdWidth = mnemBarPercent(mnems.orwdUsed, pool);
  const onDemandOn = onDemand !== "disabled";

  async function saveOnDemand() {
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/account/spending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: onDemand }),
      });
      if (!res.ok) {
        setSaveError("Could not save");
        return;
      }
      const body = (await res.json()) as { limit?: OnDemandLimit };
      if (body.limit) setOnDemand(body.limit);
      setSaved(true);
    } catch {
      setSaveError("Could not save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="esi-dash esi-dash--spending">
      <header className="esi-dash__head">
        <h1 className="esi-dash__title">Spending</h1>
        <p className="esi-dash__lede">{usage.planLabel}</p>
      </header>

      <section className="esi-dash__card esi-dash__card--wide">
        <h2 className="esi-dash__card-title">{usage.planLabel}</h2>
        <ul className="esi-dash__bars">
          <li>
            <div className="esi-dash__bar-row">
              <span>Echo</span>
              <span>
                {formatMnems(mnems.echoUsed)} · {echoPct}
              </span>
            </div>
            <div className="esi-dash__bar" aria-hidden>
              <span
                className={`esi-dash__bar-fill${echoWidth >= 80 ? " is-warn" : ""}`}
                style={{ width: `${echoWidth}%` }}
              />
            </div>
          </li>
          <li>
            <div className="esi-dash__bar-row">
              <span>Orwrd</span>
              <span>
                {formatMnems(mnems.orwdUsed)} · {orwdPct}
              </span>
            </div>
            <div className="esi-dash__bar" aria-hidden>
              <span
                className={`esi-dash__bar-fill${orwdWidth >= 80 ? " is-warn" : ""}`}
                style={{ width: `${orwdWidth}%` }}
              />
            </div>
          </li>
        </ul>
      </section>

      <section className="esi-dash__card esi-dash__card--wide">
        <div className="esi-dash__card-head-row">
          <h2 className="esi-dash__card-title">On-demand</h2>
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
              onChange={(e) => {
                setOnDemand(e.target.value as OnDemandLimit);
                setSaved(false);
                setSaveError(null);
              }}
            >
              <option value="disabled">Disabled</option>
              <option value="10">$10</option>
              <option value="25">$25</option>
              <option value="50">$50</option>
              <option value="100">$100</option>
              <option value="unlimited">Unlimited</option>
            </select>
          </label>
          <button
            type="button"
            className="esi-dash__btn esi-dash__btn--accent"
            onClick={() => void saveOnDemand()}
            disabled={saving}
          >
            {saved ? "Saved" : "Save"}
          </button>
        </div>
        {saveError ? (
          <p className="esi-dash__note" role="status">
            {saveError}
          </p>
        ) : null}
      </section>
    </div>
  );
}
