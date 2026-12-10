"use client";

import { useState } from "react";

const PILLS = ["Dynamics", "Passes", "Actions", "Signals", "Alerts", "Models"] as const;
const SUBS = ["Passes", "Actions", "Signals", "Jobs", "Holds", "Scans"] as const;
const MONTHS = ["Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

function Chart({ peak, low, day }: { peak: string; low: string; day: string }) {
  return (
    <div className="esi-os__chart">
      <div className="esi-os__chart-top">
        <span>{day}</span>
        <strong>{peak}</strong>
      </div>
      <svg viewBox="0 0 180 54" aria-hidden="true">
        <path d="M0 40 C 20 38, 30 18, 48 22 S 78 8, 96 16 130 36, 150 20 180 28, 180 24 V54 H0 Z" fill="#e7ff55" />
        <path d="M0 40 C 20 38, 30 18, 48 22 S 78 8, 96 16 130 36, 150 20 180 28, 180 24" fill="none" stroke="#111" strokeWidth="1.4" />
      </svg>
      <span className="esi-os__chart-low">{low}</span>
    </div>
  );
}

export function ChronicleBoard() {
  const [pill, setPill] = useState<(typeof PILLS)[number]>("Dynamics");
  const [sub, setSub] = useState<(typeof SUBS)[number]>("Actions");
  const [month, setMonth] = useState("Aug");

  return (
    <section className="esi-os__chronicle" id="chronicle" aria-labelledby="esi-os-chronicle">
      <div className="esi-os__device">
        <div className="esi-os__device-bar">
          <button
            type="button"
            className="esi-os__device-x"
            aria-label="Back to instrument"
            onClick={() => {
              const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              document.getElementById("instrument")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
            }}
          >
            <svg viewBox="0 0 14 14" width="12" height="12" aria-hidden="true">
              <path d="M2 2 12 12M12 2 2 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          <h2 id="esi-os-chronicle">Chronicle</h2>
          <div className="esi-os__pills" role="tablist" aria-label="Chronicle views">
            {PILLS.map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={pill === name}
                className={pill === name ? "is-on" : ""}
                onClick={() => setPill(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <div className="esi-os__device-body">
          <div className="esi-os__profile">
            <div className="esi-os__profile-card">
              <svg viewBox="0 0 88 72" aria-hidden="true">
                <rect width="88" height="72" rx="16" fill="#f4f1ea" />
                <path d="M18 50h52M28 50 V30 h10 v20M50 50 V24 h12 v26" fill="none" stroke="#2c2c2a" strokeWidth="1.6" />
                <path d="M22 30h40" stroke="#d6e24a" strokeWidth="3" />
                <circle cx="62" cy="22" r="4" fill="#e7ff55" />
              </svg>
              <div>
                <p>Line 04</p>
                <strong>North Yard</strong>
              </div>
            </div>
            <div className="esi-os__vitals">
              <div className="esi-os__vital esi-os__vital--lead">
                <span>State</span>
                <strong>Coordination</strong>
              </div>
              <div className="esi-os__vital">
                <span>Cycle</span>
                <strong>89 rpm</strong>
              </div>
              <div className="esi-os__vital">
                <span>Load</span>
                <strong>100 / 67</strong>
              </div>
              <div className="esi-os__vital">
                <span>Signal</span>
                <strong>98%</strong>
              </div>
              <div className="esi-os__vital">
                <span>Temp</span>
                <strong>36.8°C</strong>
              </div>
            </div>
          </div>

          <div className="esi-os__subs" role="tablist" aria-label="Record types">
            {SUBS.map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={sub === name}
                className={sub === name ? "is-on" : ""}
                onClick={() => setSub(name)}
              >
                {name}
              </button>
            ))}
          </div>

          <div className="esi-os__span">
            <div className="esi-os__span-line" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <div className="esi-os__col">
              <p className="esi-os__when">
                Aug
                <small>I Week</small>
              </p>
              <div className="esi-os__chip">Hold ×2</div>
              <article className="esi-os__card">
                <header>
                  <span>Load</span>
                  <small>link</small>
                </header>
                <Chart peak="180/120" low="" day="Friday" />
                <footer>
                  <span>
                    Average <strong>160 / 10</strong>
                  </span>
                  <em>+10</em>
                </footer>
              </article>
              <article className="esi-os__card esi-os__card--event">
                <header>
                  <span>Drift</span>
                </header>
                <p>Head alignment walked off the rail during the lift.</p>
              </article>
            </div>
            <div className="esi-os__col">
              <p className="esi-os__when">
                Sep
                <small>I Week</small>
              </p>
              <div className="esi-os__chip">Balance ×3</div>
              <div className="esi-os__chip">Hold ×2</div>
              <article className="esi-os__card">
                <header>
                  <span>Load</span>
                  <small>link</small>
                </header>
                <Chart peak="135/92" low="" day="Thursday" />
                <footer>
                  <span>
                    Average <strong>130 / 90</strong>
                  </span>
                  <em>-20</em>
                </footer>
              </article>
              <article className="esi-os__card esi-os__card--wave">
                <header>
                  <span>Signal</span>
                </header>
                <svg viewBox="0 0 180 46" aria-hidden="true">
                  <path d="M0 28 H28 L36 8 L46 40 L56 18 H90 L100 6 L112 38 L124 22 H180" fill="none" stroke="#111" strokeWidth="1.4" />
                </svg>
              </article>
            </div>
          </div>

          <div className="esi-os__scrub" role="tablist" aria-label="Months">
            <span className="esi-os__scrub-year">Jan 2022</span>
            {MONTHS.map((name) => {
              const hot = name === "Aug" || name === "Sep";
              return (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  aria-selected={month === name}
                  className={`${month === name ? "is-on" : ""} ${hot ? "is-hot" : ""}`}
                  onClick={() => setMonth(name)}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <p className="esi-os__sec-index">015</p>
    </section>
  );
}
