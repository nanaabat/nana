"use client";

import { useEffect, useMemo, useState } from "react";
import { Ii1ActivityFeed } from "@/components/feed/Ii1ActivityFeed";
import { pulseToHeatmap, pulseYearOptions } from "@/lib/morpho/ii1-profile-data";
import type { PublicPulseSummary } from "@/types/profile";

/**
 * Phone-home Pulse: unified usage heatmap (Vault + Line + Main II.I) plus
 * Instagram-style activity notifications below.
 */
export function Ii1PhoneHomePulsePanel({ handle }: { handle: string | null }) {
  const years = useMemo(() => pulseYearOptions(), []);
  const [year, setYear] = useState(years[0] ?? new Date().getFullYear());
  const [pulse, setPulse] = useState<PublicPulseSummary | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!handle?.trim()) {
      setReady(true);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/public/pulse/${encodeURIComponent(handle)}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok || cancelled) {
          if (!cancelled) setPulse(null);
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          pulse?: PublicPulseSummary | null;
        };
        if (!cancelled) setPulse(data.pulse ?? null);
      } catch {
        if (!cancelled) setPulse(null);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [handle]);

  const heatmap = useMemo(() => pulseToHeatmap(pulse, year), [pulse, year]);
  const contributions = useMemo(() => {
    if (!pulse?.days?.length) return 0;
    return pulse.days
      .filter((d) => new Date(`${d.date}T12:00:00Z`).getUTCFullYear() === year)
      .reduce((n, d) => n + (Number(d.events) || Number(d.count) || 0), 0);
  }, [pulse, year]);

  if (!handle) {
    return (
      <section className="ii1-phone-home-pulse" aria-label="Pulse">
        <p className="ii1-phone-home-pulse__empty">Sign in to see your Pulse and activity.</p>
      </section>
    );
  }

  return (
    <section className="ii1-phone-home-pulse" aria-label="Pulse and activity">
      <div className="ii1-phone-home-pulse__years" role="tablist" aria-label="Pulse year">
        {years.map((y) => (
          <button
            key={y}
            type="button"
            role="tab"
            aria-selected={y === year}
            className={`ii1-phone-home-pulse__year${y === year ? " is-on" : ""}`}
            onClick={() => setYear(y)}
          >
            {y}
          </button>
        ))}
      </div>

      <div
        className="ii1-heat ii1-heat--love"
        aria-label={`${contributions} contributions in ${year}`}
      >
        <div className="ii1-heat__head">
          <p className="ii1-heat__count">
            <strong>{ready ? contributions : "…"}</strong> contributions in {year}
          </p>
        </div>
        <div className="ii1-heat__months" aria-hidden>
          {["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"].map(
            (m) => (
              <span key={m}>{m}</span>
            ),
          )}
        </div>
        <div
          className="ii1-heat__grid"
          role="img"
          aria-label="Usage pulse across Vault, Line, and II.I"
        >
          {heatmap.map((week, wi) => (
            <div key={wi} className="ii1-heat__week">
              {week.map((level, di) => (
                <span
                  key={di}
                  className={`ii1-heat__cell ii1-heat__cell--${level}`}
                  title={`Level ${level}`}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="ii1-heat__legend">
          <span>Less</span>
          <span className="ii1-heat__cell ii1-heat__cell--0" />
          <span className="ii1-heat__cell ii1-heat__cell--1" />
          <span className="ii1-heat__cell ii1-heat__cell--2" />
          <span className="ii1-heat__cell ii1-heat__cell--3" />
          <span className="ii1-heat__cell ii1-heat__cell--4" />
          <span>More</span>
        </div>
      </div>

      <Ii1ActivityFeed embed />
    </section>
  );
}
