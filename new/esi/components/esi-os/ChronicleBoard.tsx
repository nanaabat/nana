"use client";

import { useRef, useState } from "react";
import { useFrameScale } from "@/components/esi-os/use-frame-scale";

const TOP = ["Dynamics", "Passes", "Actions", "Signals", "Alerts", "Models"] as const;
const MONTHS = ["Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Chart({ day, value }: { day: string; value: string }) {
  return (
    <div className="ch__chart">
      <div><span>{day}</span><strong>{value}</strong></div>
      <svg viewBox="0 0 220 48" aria-hidden="true">
        <path d="M0 34 C 24 32, 40 14, 62 18 S 100 6, 124 14 168 32, 196 16 220 22, 220 20 V48 H0 Z" fill="#eaff3d" />
        <path d="M0 34 C 24 32, 40 14, 62 18 S 100 6, 124 14 168 32, 196 16 220 22, 220 20" fill="none" stroke="#111" strokeWidth="1.6" />
      </svg>
    </div>
  );
}

export function ChronicleBoard() {
  const ref = useRef<HTMLElement>(null);
  const scale = useFrameScale(ref, 1200);
  const [top, setTop] = useState<(typeof TOP)[number]>("Dynamics");
  const [month, setMonth] = useState("Aug");

  return (
    <section className="ch" id="chronicle" ref={ref} aria-labelledby="esi-os-chronicle">
      <div className="ch__s" style={{ transform: `scale(${scale})` }}>
        <div className="ch__device">
          <div className="ch__bar">
            <button type="button" className="ch__x" aria-label="Back to instrument" onClick={() => document.getElementById("instrument")?.scrollIntoView({ behavior: "smooth" })}>
              <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 2 10 10M10 2 2 10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </button>
            <h2 id="esi-os-chronicle">Chronicle</h2>
            <div className="ch__pills" role="tablist">
              {TOP.map((name) => (
                <button key={name} type="button" role="tab" aria-selected={top === name} className={top === name ? "is-on" : ""} onClick={() => setTop(name)}>{name}</button>
              ))}
            </div>
          </div>
          <div className="ch__body">
            <div className="ch__head">
            <div className="ch__id">
              <div className="ch__photo" aria-hidden="true">
                <svg viewBox="0 0 72 64"><rect width="72" height="64" rx="14" fill="#f3efe6" /><path d="M16 46h40M22 46V28h8v18M42 46V22h10v24" fill="none" stroke="#222" strokeWidth="1.6" /><circle cx="52" cy="18" r="4" fill="#eaff3d" /></svg>
              </div>
              <div><small>Line 04</small><strong>North Yard</strong></div>
            </div>
            <div className="ch__vitals">
              <div className="ch__v ch__v--l"><span>State</span><strong>Coordination</strong></div>
              <div className="ch__v"><span>Cycle</span><strong>89 rpm</strong></div>
              <div className="ch__v"><span>Load</span><strong>100 / 67</strong></div>
              <div className="ch__v"><span>Signal</span><strong>98%</strong></div>
              <div className="ch__v"><span>Temp</span><strong>36.8°C</strong></div>
            </div>
            </div>
            <div className="ch__subs">
              {["Passes", "Actions", "Signals", "Jobs", "Holds", "Scans"].map((n) => <span key={n}>{n}</span>)}
            </div>
            <div className="ch__line" aria-hidden="true"><i /><i /><i /></div>
            <div className="ch__cols">
              <div>
                <p className="ch__when">Aug<small>I Week</small></p>
                <div className="ch__chip">Hold ×2</div>
                <article className="ch__card">
                  <header><span>Load</span><small>link</small></header>
                  <Chart day="Friday" value="180/120" />
                  <footer><span>Average <b>160 / 10</b></span><em>+10</em></footer>
                </article>
                <article className="ch__card"><header><span>Drift</span></header><p>Head alignment walked off the rail.</p></article>
              </div>
              <div>
                <p className="ch__when">Sep<small>I Week</small></p>
                <div className="ch__chip">Balance ×3</div>
                <div className="ch__chip">Hold ×2</div>
                <article className="ch__card">
                  <header><span>Load</span><small>link</small></header>
                  <Chart day="Thursday" value="135/92" />
                  <footer><span>Average <b>130 / 90</b></span><em>-20</em></footer>
                </article>
                <article className="ch__card ch__card--wave">
                  <header><span>Signal</span></header>
                  <svg viewBox="0 0 200 40" aria-hidden="true"><path d="M0 24 H30 L40 6 L52 34 L64 16 H100 L112 4 L126 32 L140 18 H200" fill="none" stroke="#111" strokeWidth="1.5" /></svg>
                </article>
              </div>
            </div>
            <div className="ch__scrub" role="tablist" aria-label="Months">
              <span>Jan 2022</span>
              {MONTHS.map((name) => (
                <button key={name} type="button" role="tab" aria-selected={month === name} className={`${month === name ? "is-on" : ""} ${name === "Aug" || name === "Sep" ? "is-hot" : ""}`} onClick={() => setMonth(name)}>{name}</button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
