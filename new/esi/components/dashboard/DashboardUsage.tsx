"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatMnems, mnemBarPercent } from "@/lib/billing/mnem-allowance";
import type { DashboardUsageSnapshot } from "@/lib/dashboard/model-usage-types";
import {
  buildCumulativeMnemSeries,
  rangeLabel,
  type MnemUsageRange,
} from "@/lib/dashboard/mnem-usage-series";

type Props = { usage: DashboardUsageSnapshot };

const RANGES: { id: MnemUsageRange; label: string }[] = [
  { id: "1d", label: "1d" },
  { id: "7d", label: "7d" },
  { id: "30d", label: "30d" },
  { id: "mtd", label: "MTD" },
  { id: "last_month", label: "Last month" },
];

function MnemChart({
  points,
}: {
  points: ReturnType<typeof buildCumulativeMnemSeries>;
}) {
  const w = 640;
  const h = 220;
  const pad = { t: 16, r: 12, b: 28, l: 44 };
  const innerW = w - pad.l - pad.r;
  const innerH = h - pad.t - pad.b;
  const maxY = Math.max(10, ...points.map((p) => p.total));
  const n = Math.max(1, points.length - 1);
  const xAt = (i: number) => pad.l + (i / n) * innerW;
  const yAt = (v: number) => pad.t + innerH - (v / maxY) * innerH;

  const echoArea = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i)},${yAt(p.echo + p.orwd)}`)
    .join(" ");
  const echoClose = `${echoArea} L${xAt(points.length - 1)},${yAt(0)} L${xAt(0)},${yAt(0)} Z`;
  const orwdTop = points.map((p, i) => `${i === 0 ? "M" : "L"}${xAt(i)},${yAt(p.orwd)}`).join(" ");
  const orwdClose = `${orwdTop} L${xAt(points.length - 1)},${yAt(0)} L${xAt(0)},${yAt(0)} Z`;
  const ticks = [0, 0.5, 1].map((t) => Math.round(maxY * t));

  return (
    <div className="esi-dash__chart-wrap">
      <svg className="esi-dash__chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Cumulative Mnems">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={yAt(t)} y2={yAt(t)} className="esi-dash__chart-grid" />
            <text x={pad.l - 8} y={yAt(t) + 4} textAnchor="end" className="esi-dash__chart-axis">
              {formatMnems(t)}
            </text>
          </g>
        ))}
        <path d={echoClose} className="esi-dash__chart-fill esi-dash__chart-fill--echo" />
        <path d={orwdClose} className="esi-dash__chart-fill esi-dash__chart-fill--orwd" />
        {points.length > 0 ? (
          <line
            x1={xAt(points.length - 1)}
            x2={xAt(points.length - 1)}
            y1={pad.t}
            y2={pad.t + innerH}
            className="esi-dash__chart-today"
          />
        ) : null}
        {points.length > 0 ? (
          <>
            <text x={xAt(0)} y={h - 8} className="esi-dash__chart-axis">
              {points[0]!.label}
            </text>
            <text x={xAt(points.length - 1)} y={h - 8} textAnchor="end" className="esi-dash__chart-axis">
              {points[points.length - 1]!.label}
            </text>
          </>
        ) : null}
      </svg>
      <ul className="esi-dash__chart-legend" aria-label="Models">
        <li>
          <span className="esi-dash__swatch esi-dash__swatch--echo" />
          Echo
        </li>
        <li>
          <span className="esi-dash__swatch esi-dash__swatch--orwd" />
          Orwrd
        </li>
      </ul>
    </div>
  );
}

export function DashboardUsage({ usage }: Props) {
  const { mnems } = usage;
  const [range, setRange] = useState<MnemUsageRange>("7d");
  const points = useMemo(
    () =>
      buildCumulativeMnemSeries({
        range,
        echoUsed: mnems.echoUsed,
        orwdUsed: mnems.orwdUsed,
        burnDays: mnems.burnDays,
      }),
    [range, mnems.echoUsed, mnems.orwdUsed, mnems.burnDays]
  );

  const includedTotal = mnems.unlimited
    ? mnems.totalUsed
    : Math.min(mnems.totalUsed, mnems.totalIncluded ?? mnems.totalUsed);

  function exportCsv() {
    const rows = [
      ["date", "echo_mnems", "orwd_mnems", "total_mnems"],
      ...points.map((p) => [p.date, String(p.echo), String(p.orwd), String(p.total)]),
    ];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `esi-mnems-usage-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="esi-dash esi-dash--usage">
      <header className="esi-dash__head esi-dash__head--row">
        <div>
          <h1 className="esi-dash__title">Usage</h1>
          <p className="esi-dash__lede">
            Mnems for {usage.planLabel}
            {mnems.unlimited ? " · unlimited, still recorded" : ""}.
          </p>
        </div>
        <div className="esi-dash__range" role="group" aria-label="Date range">
          <span className="esi-dash__range-label">{rangeLabel(range)}</span>
          <div className="esi-dash__range-chips">
            {RANGES.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`esi-dash__chip${range === r.id ? " is-active" : ""}`}
                aria-pressed={range === r.id}
                onClick={() => setRange(r.id)}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {mnems.freeFinishActive ? (
        <p className="esi-dash__banner" role="status">
          Included Mnems used up. Free-finish Mnems still count until reset.
        </p>
      ) : null}
      {mnems.unlimited ? (
        <p className="esi-dash__banner esi-dash__banner--muted" role="status">
          Staff / admin: no Mnem cap. Echo and Orwrd burns still record.
        </p>
      ) : null}

      <section className="esi-dash__grid esi-dash__grid--3">
        <article className="esi-dash__stat">
          <p className="esi-dash__card-kicker">Total Mnems</p>
          <p className="esi-dash__stat-value">{formatMnems(mnems.totalUsed)}</p>
        </article>
        <article className="esi-dash__stat">
          <p className="esi-dash__card-kicker">Included</p>
          <p className="esi-dash__stat-value">{formatMnems(includedTotal)}</p>
        </article>
        <article className="esi-dash__stat">
          <p className="esi-dash__card-kicker">On-demand</p>
          <p className="esi-dash__stat-value">{formatMnems(mnems.onDemandUsed)}</p>
        </article>
      </section>

      <section className="esi-dash__card esi-dash__card--wide">
        <div className="esi-dash__card-head-row">
          <div>
            <h2 className="esi-dash__card-title">Your usage</h2>
            <p className="esi-dash__card-body">Cumulative Mnems from Echo and Orwrd work burns.</p>
          </div>
          <span className="esi-dash__pill">Group by: Model</span>
        </div>
        <MnemChart points={points} />
        {mnems.totalUsed <= 0 ? (
          <p className="esi-dash__chart-empty">
            No Mnem burns yet this period. Land exact geometry (Echo) or run Orwrd suggest to start
            the chart.
          </p>
        ) : null}
        <div className="esi-dash__card-actions esi-dash__card-actions--end">
          <button type="button" className="esi-dash__btn" onClick={exportCsv}>
            Export CSV
          </button>
          <Link href="/account/spending" className="esi-dash__link">
            Spending
          </Link>
        </div>
      </section>

      <section className="esi-dash__card esi-dash__card--wide">
        <h2 className="esi-dash__card-title">Mnems by model</h2>
        <ul className="esi-dash__bars">
          <li>
            <div className="esi-dash__bar-row">
              <span>Echo Mnems</span>
              <span>
                {formatMnems(mnems.echoUsed)}
                {mnems.unlimited || mnems.echoIncluded == null
                  ? " · ∞"
                  : ` / ${formatMnems(mnems.echoIncluded)}`}
              </span>
            </div>
            <div className="esi-dash__bar" aria-hidden>
              <span
                className={`esi-dash__bar-fill${mnemBarPercent(mnems.echoUsed, mnems.echoIncluded) >= 80 ? " is-warn" : ""}`}
                style={{
                  width: mnems.unlimited
                    ? "0%"
                    : `${mnemBarPercent(mnems.echoUsed, mnems.echoIncluded)}%`,
                }}
              />
            </div>
          </li>
          <li>
            <div className="esi-dash__bar-row">
              <span>Orwrd Mnems</span>
              <span>
                {formatMnems(mnems.orwdUsed)}
                {mnems.unlimited || mnems.orwdIncluded == null
                  ? " · ∞"
                  : ` / ${formatMnems(mnems.orwdIncluded)}`}
              </span>
            </div>
            <div className="esi-dash__bar" aria-hidden>
              <span
                className={`esi-dash__bar-fill${mnemBarPercent(mnems.orwdUsed, mnems.orwdIncluded) >= 80 ? " is-warn" : ""}`}
                style={{
                  width: mnems.unlimited
                    ? "0%"
                    : `${mnemBarPercent(mnems.orwdUsed, mnems.orwdIncluded)}%`,
                }}
              />
            </div>
          </li>
        </ul>
        <p className="esi-dash__note">
          Echo Mnems: exact materialize (Land). Orwrd Mnems: suggest and branch. Capture and scrub do
          not spend Mnems.
        </p>
      </section>
    </div>
  );
}
