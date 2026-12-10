"use client";

import { useState } from "react";

const CHIPS = ["Hold", "Lift", "Align", "Scan", "Route", "Seal", "Yield", "Park", "Idle", "Brace"] as const;

export function FieldBoard() {
  const [on, setOn] = useState<string>("Scan");
  const [rail, setRail] = useState("star");

  return (
    <section className="esi-os__field" id="field" aria-labelledby="esi-os-field">
      <h2 id="esi-os-field" className="esi-os__sr">
        Field
      </h2>
      <div className="esi-os__widget">
        <div className="esi-os__widget-rail" role="toolbar" aria-label="Bay tools">
          <button type="button" className={rail === "star" ? "is-on" : ""} aria-pressed={rail === "star"} aria-label="Mark" onClick={() => setRail("star")}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M8 2.2 9.2 6.2 13.4 6.4 10.2 8.8 11.2 13 8 10.8 4.8 13 5.8 8.8 2.6 6.4 6.8 6.2Z" fill="none" stroke="currentColor" strokeWidth="1.2" />
            </svg>
          </button>
          <span className="esi-os__widget-dots" aria-hidden="true">
            <i /><i /><i /><i />
          </span>
          <button type="button" className={rail === "lens" ? "is-on" : ""} aria-pressed={rail === "lens"} aria-label="Lens" onClick={() => setRail("lens")}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <circle cx="8" cy="8" r="4" fill="none" stroke="currentColor" strokeWidth="1.3" />
            </svg>
          </button>
          <span className="esi-os__widget-dots" aria-hidden="true">
            <i /><i />
          </span>
          <button type="button" className="esi-os__widget-orb" aria-label="Bay home" onClick={() => setRail("orb")} />
        </div>

        <div className="esi-os__media">
          <p>Bay 04</p>
          <svg viewBox="0 0 64 48" aria-hidden="true">
            <circle cx="18" cy="16" r="5" fill="#f2f2f2" />
            <path d="M6 40 22 22l10 12 8-8 16 14H6Z" fill="#f4f4f4" />
          </svg>
          <span>Live yard</span>
        </div>

        <div className="esi-os__stack">
          <article>
            <span />
            <span />
          </article>
          <article>
            <span />
            <span />
            <span />
          </article>
          <article className="is-tall">
            <span />
            <span />
          </article>
          <article className="is-light">
            <i />
          </article>
        </div>

        <div className="esi-os__chips">
          <div className="esi-os__chips-bar" aria-hidden="true">
            <span />
            <span />
          </div>
          <div className="esi-os__chips-grid" role="group" aria-label="Bay commands">
            {CHIPS.map((name) => (
              <button
                key={name}
                type="button"
                className={on === name ? "is-on" : ""}
                aria-pressed={on === name}
                onClick={() => setOn(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        <div className="esi-os__fan" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>
      <p className="esi-os__field-close">Making the physical world programmable, intelligent and coordinated.</p>
      <p className="esi-os__sec-index esi-os__sec-index--light">016</p>
    </section>
  );
}
