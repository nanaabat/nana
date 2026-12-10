"use client";

import { useRef, useState } from "react";
import { useFrameScale } from "@/components/esi-os/use-frame-scale";
import "./boards.css";

const RAIL = ["mark", "home", "activity", "spark", "share", "grid", "cube"] as const;

function Icon({ id }: { id: string }) {
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (id === "mark") return <svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 1.6 9.2 6.2 14 7.2 9.2 8.4 8 13 6.8 8.4 2 7.2 6.8 6.2Z" {...s} /></svg>;
  if (id === "home") return <svg viewBox="0 0 16 16" width="16" height="16"><path d="M2.8 7.2 8 3.2l5.2 4V13H2.8Z" {...s} /></svg>;
  if (id === "activity") return <svg viewBox="0 0 16 16" width="16" height="16"><circle cx="8" cy="8" r="5" {...s} /><path d="M8 8 10.6 6.2" {...s} /></svg>;
  if (id === "spark") return <svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 2.2 9.2 6.4 13.4 7.4 9.2 8.6 8 12.8 6.8 8.6 2.6 7.4 6.8 6.4Z" {...s} /></svg>;
  if (id === "share") return <svg viewBox="0 0 16 16" width="16" height="16"><circle cx="4" cy="8" r="1.3" {...s} /><circle cx="12" cy="4" r="1.3" {...s} /><circle cx="12" cy="12" r="1.3" {...s} /><path d="M5.2 7.3 10.6 4.6M5.2 8.7l5.4 2.6" {...s} /></svg>;
  if (id === "grid") return <svg viewBox="0 0 16 16" width="16" height="16"><rect x="3" y="3" width="4" height="3.2" rx="0.4" {...s} /><rect x="9" y="3" width="4" height="3.2" rx="0.4" {...s} /><rect x="3" y="8" width="4" height="3.2" rx="0.4" {...s} /><rect x="9" y="8" width="4" height="3.2" rx="0.4" {...s} /></svg>;
  return <svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 2.4 13 5v6L8 13.6 3 11V5Z" {...s} /></svg>;
}

export function SystemsBoard() {
  const ref = useRef<HTMLElement>(null);
  const scale = useFrameScale(ref, 1200);
  const [rail, setRail] = useState("home");
  const [tab, setTab] = useState("Workflows");
  const [doc, setDoc] = useState("fund");

  const tree = [
    { id: "atlas", label: "Yard Management's", count: 12, x: 0 },
    { id: "cycle", label: "2026 Cycle's", count: 2, x: 18 },
    { id: "line", label: "Line Process", count: 4, x: 36 },
    { id: "power", label: "Power Process", count: 3, x: 36 },
    { id: "fund", label: "Fundamentals", count: 4, x: 36 },
    { id: "off", label: "Off Grid Nodes", count: 5, x: 18 },
  ];

  return (
    <section className="db" id="systems" ref={ref} aria-labelledby="esi-os-systems">
      <div className="db__s" style={{ transform: `scale(${scale})` }}>
        <div className="db__rail">
          {RAIL.map((id) => (
            <button key={id} type="button" className={rail === id ? "is-on" : ""} aria-label={id} aria-pressed={rail === id} onClick={() => setRail(id)}>
              <Icon id={id} />
            </button>
          ))}
        </div>
        <p className="db__vert">ESI OS</p>
        <button type="button" className="db__gear" aria-label="Settings">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <circle cx="8" cy="8" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M8 2.2v1.5M8 12.3v1.5M2.2 8h1.5M12.3 8h1.5M3.8 3.8l1.1 1.1M11.1 11.1l1.1 1.1M12.2 3.8l-1.1 1.1M4.9 11.1 3.8 12.2" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        </button>

        <div className="db__win">
          <div className="db__side">
            <div className="db__dots" aria-hidden="true"><i /><i /><i /></div>
            <div className="db__who">
              <span className="db__ava" aria-hidden="true" />
              <div>
                <strong>North Yard <small>▾</small></strong>
                <em>line04@esi.systems</em>
              </div>
            </div>
            <p className="db__g">Projects</p>
            <button type="button" className="db__row is-on"><span>Dashboard</span><small>0</small></button>
            <button type="button" className="db__row"><span>Devices</span></button>
            <button type="button" className="db__row"><span>Shared Fleets</span></button>
            <p className="db__g">Status</p>
            <button type="button" className="db__row"><span>Online</span><small>3</small></button>
            <button type="button" className="db__row"><span>Updates</span><small>2</small></button>
            <button type="button" className="db__row"><span>Field Review</span></button>
            <p className="db__g">History</p>
            <button type="button" className="db__row"><span>Recently Run</span></button>
            <button type="button" className="db__row"><span>Archive</span></button>
            <div className="db__gh"><p className="db__g">Documents</p><button type="button" aria-label="Add">+</button></div>
            <label className="db__search"><span>Search</span></label>
            <div className="db__tree">
              {tree.map((row) => (
                <button key={row.id} type="button" className={doc === row.id ? "is-on" : ""} style={{ paddingLeft: 12 + row.x }} aria-pressed={doc === row.id} onClick={() => setDoc(row.id)}>
                  <span>{row.label}</span><small>{row.count}</small>
                </button>
              ))}
            </div>
          </div>
          <div className="db__main">
            <h2 id="esi-os-systems">Dashboard</h2>
            <p className="db__sub">All Your Fleets And Permissions</p>
            <article className="db__metric">
              <p>Executions</p>
              <div><strong>340</strong><span>↑204%</span></div>
            </article>
            <a className="db__report" href="#chronicle">See Report →</a>
            <h3>Executions</h3>
            <div className="db__tabs" role="tablist">
              {["Workflows", "Permissions", "Telemetry"].map((name) => (
                <button key={name} type="button" role="tab" aria-selected={tab === name} className={tab === name ? "is-on" : ""} onClick={() => setTab(name)}>{name}</button>
              ))}
            </div>
            <label className="db__search db__search--m"><span>Search</span></label>
            <div className="db__blank" role="tabpanel" />
          </div>
        </div>
      </div>
    </section>
  );
}
