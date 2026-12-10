"use client";

import { useRef, useState } from "react";
import { useFrameScale } from "@/components/esi-os/use-frame-scale";

const TOP = [
  { name: "Dynamics", icon: "search" },
  { name: "Passes", icon: "doc" },
  { name: "Actions", icon: "pill" },
  { name: "Signals", icon: "flask" },
  { name: "Alerts", icon: "sun" },
  { name: "Models", icon: "dna" },
] as const;

function Mini({ icon }: { icon: string }) {
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (icon === "search") return <svg viewBox="0 0 16 16" width="14" height="14"><circle cx="7" cy="7" r="3.2" {...s} /><path d="m9.6 9.6 3 3" {...s} /></svg>;
  if (icon === "doc") return <svg viewBox="0 0 16 16" width="14" height="14"><path d="M4 2.5h5l3 3V13.5H4Z" {...s} /></svg>;
  if (icon === "pill") return <svg viewBox="0 0 16 16" width="14" height="14"><rect x="2.5" y="6" width="11" height="4" rx="2" {...s} /></svg>;
  if (icon === "flask") return <svg viewBox="0 0 16 16" width="14" height="14"><path d="M6 2.5h4M7 2.5v4L3.5 13h9L9 6.5v-4" {...s} /></svg>;
  if (icon === "sun") return <svg viewBox="0 0 16 16" width="14" height="14"><circle cx="8" cy="8" r="2.2" {...s} /><path d="M8 2.5v1.5M8 12v1.5M2.5 8H4M12 8h1.5M4.2 4.2l1 1M10.8 10.8l1 1M11.8 4.2l-1 1M5.2 10.8l-1 1" {...s} /></svg>;
  if (icon === "dna") return <svg viewBox="0 0 16 16" width="14" height="14"><path d="M5 2.5c4 3 4 8 0 11M11 2.5c-4 3-4 8 0 11M6 6h4M6 10h4" {...s} /></svg>;
  if (icon === "link") return <svg viewBox="0 0 16 16" width="14" height="14"><path d="M6.5 9.5 9.5 6.5M6 7.2 4.6 8.6a2.2 2.2 0 0 0 3.1 3.1L9.1 10.3M10 8.8l1.4-1.4a2.2 2.2 0 0 0-3.1-3.1L6.9 5.7" {...s} /></svg>;
  return <svg viewBox="0 0 16 16" width="14" height="14"><circle cx="8" cy="8" r="3" {...s} /></svg>;
}

export function ChronicleBoard() {
  const ref = useRef<HTMLElement>(null);
  const scale = useFrameScale(ref, 1200);
  const [top, setTop] = useState("Dynamics");

  return (
    <section className="ch" id="chronicle" ref={ref} aria-labelledby="esi-os-chronicle">
      <div className="ch__s" style={{ transform: `scale(${scale})` }}>
        <div className="ch__device">
          <header className="ch__bar">
            <button type="button" className="ch__x" aria-label="Close">
              <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2 2 10 10M10 2 2 10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
            </button>
            <h2 id="esi-os-chronicle">Chronicle</h2>
            <div className="ch__pills" role="tablist" aria-label="Chronicle">
              {TOP.map((item) => (
                <button key={item.name} type="button" role="tab" aria-selected={top === item.name} className={top === item.name ? "is-on" : ""} onClick={() => setTop(item.name)}>
                  <Mini icon={item.icon} />
                  {item.name}
                </button>
              ))}
            </div>
          </header>
          <div className="ch__body">
            <div className="ch__head">
              <div className="ch__id">
                <span className="ch__photo" aria-hidden="true" />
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
              {["Passes", "Actions", "Signals", "Jobs", "Holds", "Scans"].map((n) => (
                <span key={n}><Mini icon="doc" />{n}</span>
              ))}
            </div>
            <div className="ch__stage">
              <svg className="ch__wires" viewBox="0 0 980 430" aria-hidden="true">
                <path d="M40 28 H940" stroke="#e2c8b8" strokeWidth="1.4" />
                <path d="M150 28 V70 H250" fill="none" stroke="#cfc8bc" strokeWidth="1.3" />
                <path d="M250 150 V230 H360" fill="none" stroke="#cfc8bc" strokeWidth="1.3" />
                <path d="M470 28 V78" fill="none" stroke="#cfc8bc" strokeWidth="1.3" />
                <path d="M620 120 V200 H720" fill="none" stroke="#cfc8bc" strokeWidth="1.3" />
                <path d="M720 250 V320 H820" fill="none" stroke="#cfc8bc" strokeWidth="1.3" />
              </svg>
              <i className="ch__node" style={{ left: 132, top: 14 }} />
              <i className="ch__node" style={{ left: 452, top: 14 }} />
              <button type="button" className="ch__plus" aria-label="Add">+</button>
              <button type="button" className="ch__arrow ch__arrow--l" aria-label="Earlier">‹</button>
              <button type="button" className="ch__arrow ch__arrow--r" aria-label="Later">›</button>
              <p className="ch__when" style={{ left: 118, top: 52 }}>Aug<small>I Week</small></p>
              <div className="ch__chip" style={{ left: 168, top: 92 }}><Mini icon="link" /> Hold ×2</div>
              <article className="ch__card ch__card--bp" style={{ left: 250, top: 118 }}>
                <header><span>Load</span><small>↗</small></header>
                <div className="ch__chart">
                  <div><span>Friday</span><strong>180/120</strong></div>
                  <svg viewBox="0 0 220 46" aria-hidden="true"><path d="M0 32 C 30 30, 48 12, 70 16 S 110 6, 140 16 180 30, 220 18 V46 H0 Z" fill="#e7ff4a" /><path d="M0 32 C 30 30, 48 12, 70 16 S 110 6, 140 16 180 30, 220 18" fill="none" stroke="#111" strokeWidth="1.5" /></svg>
                </div>
                <footer><span>Average <b>160 / 10</b></span><em>+10</em></footer>
              </article>
              <article className="ch__card" style={{ left: 250, top: 292 }}>
                <header><span>Drift</span><small>↗</small></header>
                <p>Headache on the rail. Alignment walked off during the lift.</p>
              </article>
              <p className="ch__when" style={{ left: 500, top: 52 }}>Sep<small>I Week</small></p>
              <div className="ch__chip" style={{ left: 540, top: 78 }}><Mini icon="link" /> Balance ×3</div>
              <div className="ch__chip" style={{ left: 540, top: 118 }}><Mini icon="link" /> Hold ×2</div>
              <article className="ch__card ch__card--bp" style={{ left: 680, top: 70 }}>
                <header><span>Load</span><small>↗</small></header>
                <div className="ch__chart">
                  <div><span>Thursday</span><strong>135/92</strong></div>
                  <svg viewBox="0 0 220 46" aria-hidden="true"><path d="M0 30 C 40 28, 70 18, 110 20 S 170 26, 220 16 V46 H0 Z" fill="#e7ff4a" /><path d="M0 30 C 40 28, 70 18, 110 20 S 170 26, 220 16" fill="none" stroke="#111" strokeWidth="1.5" /></svg>
                </div>
                <footer><span>Average <b>130 / 90</b></span><em>-20</em></footer>
              </article>
              <article className="ch__card" style={{ left: 680, top: 268 }}>
                <header><span>Signal</span><small>↗</small></header>
                <svg viewBox="0 0 220 42" aria-hidden="true"><path d="M0 26 H24 L36 8 L50 36 L66 18 H110 L124 6 L140 34 L156 16 H220" fill="none" stroke="#111" strokeWidth="1.6" /></svg>
              </article>
            </div>
            <div className="ch__scrub">
              <span className="ch__scrub-y">Jan 2022</span>
              {["Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"].map((m) => (
                <button key={m} type="button" className={m === "Aug" || m === "Sep" ? "is-dot" : ""}>{m}</button>
              ))}
              <div className="ch__scrub-dark">
                <span>Aug</span><i /><span>Sep</span><i /><span>Oct</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
