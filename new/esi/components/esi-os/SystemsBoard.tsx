"use client";

import { useMemo, useState } from "react";

const RAIL = [
  { id: "mark", label: "Esi" },
  { id: "home", label: "Home" },
  { id: "activity", label: "Activity" },
  { id: "spark", label: "Signals" },
  { id: "share", label: "Share" },
  { id: "grid", label: "Grid" },
  { id: "cube", label: "Models" },
] as const;

const TREE = [
  { id: "atlas", label: "Site Atlas", count: 12, depth: 0 },
  { id: "cycle", label: "2026 Cycle", count: 2, depth: 1 },
  { id: "line", label: "Line Start", count: 4, depth: 2 },
  { id: "power", label: "Power Path", count: 3, depth: 2 },
  { id: "fund", label: "Fundamentals", count: 4, depth: 2 },
  { id: "off", label: "Off Grid Nodes", count: 5, depth: 1 },
] as const;

function RailIcon({ id }: { id: string }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (id === "mark") {
    return (
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <path d="M8 1.5 9.2 6.2 14 7.2 9.2 8.4 8 13.2 6.8 8.4 2 7.2 6.8 6.2Z" {...p} />
      </svg>
    );
  }
  if (id === "home") {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d="M3 7.2 8 3.2l5 4V13H3Z" {...p} />
      </svg>
    );
  }
  if (id === "activity") {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <circle cx="8" cy="8" r="5" {...p} />
        <path d="M8 8 11 6" {...p} />
      </svg>
    );
  }
  if (id === "spark") {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d="M8 2.2 9.1 6.4 13.4 7.4 9.1 8.6 8 12.8 6.9 8.6 2.6 7.4 6.9 6.4Z" {...p} />
      </svg>
    );
  }
  if (id === "share") {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <circle cx="4" cy="8" r="1.4" {...p} />
        <circle cx="12" cy="4.2" r="1.4" {...p} />
        <circle cx="12" cy="11.8" r="1.4" {...p} />
        <path d="M5.3 7.2 10.6 4.8M5.3 8.8l5.3 2.4" {...p} />
      </svg>
    );
  }
  if (id === "grid") {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <rect x="3" y="3" width="4" height="4" rx="0.6" {...p} />
        <rect x="9" y="3" width="4" height="4" rx="0.6" {...p} />
        <rect x="3" y="9" width="4" height="4" rx="0.6" {...p} />
        <rect x="9" y="9" width="4" height="4" rx="0.6" {...p} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M8 2.4 13 5v6L8 13.6 3 11V5Z" {...p} />
    </svg>
  );
}

export function SystemsBoard() {
  const [rail, setRail] = useState("home");
  const [tab, setTab] = useState("Workflows");
  const [q, setQ] = useState("");
  const [doc, setDoc] = useState("fund");
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return TREE;
    return TREE.filter((row) => row.label.toLowerCase().includes(needle));
  }, [q]);

  return (
    <section className="esi-os__systems" id="systems" aria-labelledby="esi-os-systems">
      <div className="esi-os__sys">
        <div className="esi-os__sys-railwrap">
          <div className="esi-os__sys-rail" role="toolbar" aria-label="Sections">
            {RAIL.map((item) => (
              <button
                key={item.id}
                type="button"
                className={rail === item.id ? "is-on" : ""}
                aria-pressed={rail === item.id}
                aria-label={item.label}
                onClick={() => setRail(item.id)}
              >
                <RailIcon id={item.id} />
              </button>
            ))}
          </div>
          <p className="esi-os__sys-vert" aria-hidden="true">
            ESI OS
          </p>
          <button type="button" className="esi-os__sys-gear" aria-label="Settings">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <circle cx="8" cy="8" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <path d="M8 2.2v1.6M8 12.2v1.6M2.2 8h1.6M12.2 8h1.6M4 4l1.1 1.1M10.9 10.9 12 12M12 4l-1.1 1.1M5.1 10.9 4 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="esi-os__window">
          <aside className="esi-os__side">
            <div className="esi-os__dots" aria-hidden="true">
              <i /><i /><i />
            </div>
            <div className="esi-os__who-row">
              <span className="esi-os__avatar" aria-hidden="true">
                <svg viewBox="0 0 32 32" width="32" height="32">
                  <circle cx="16" cy="16" r="16" fill="#2a2a2e" />
                  <circle cx="16" cy="13" r="4.2" fill="#e8e8ea" />
                  <path d="M7.5 25.5c1.6-4 4.6-6 8.5-6s6.9 2 8.5 6" fill="#e8e8ea" />
                </svg>
              </span>
              <div>
                <p className="esi-os__who-name">
                  North Yard <span aria-hidden="true">▾</span>
                </p>
                <p className="esi-os__who-mail">line.04@esi.systems</p>
              </div>
            </div>

            <p className="esi-os__group">Projects</p>
            <ul className="esi-os__navlist">
              <li>
                <button type="button" className="is-on">
                  <span>Dashboard</span>
                  <small>0</small>
                </button>
              </li>
              <li>
                <button type="button">
                  <span>Devices</span>
                </button>
              </li>
              <li>
                <button type="button">
                  <span>Shared Fleets</span>
                </button>
              </li>
            </ul>

            <p className="esi-os__group">Status</p>
            <ul className="esi-os__navlist">
              <li>
                <button type="button">
                  <span>Online</span>
                  <small>3</small>
                </button>
              </li>
              <li>
                <button type="button">
                  <span>Updates</span>
                  <small>2</small>
                </button>
              </li>
              <li>
                <button type="button">
                  <span>Field Review</span>
                </button>
              </li>
            </ul>

            <p className="esi-os__group">History</p>
            <ul className="esi-os__navlist">
              <li>
                <button type="button">
                  <span>Recently Run</span>
                </button>
              </li>
              <li>
                <button type="button">
                  <span>Archive</span>
                </button>
              </li>
            </ul>

            <div className="esi-os__group-row">
              <p className="esi-os__group">Documents</p>
              <button type="button" className="esi-os__plus" aria-label="Add document">
                +
              </button>
            </div>
            <label className="esi-os__search">
              <span className="esi-os__sr">Search documents</span>
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <circle cx="7" cy="7" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.3" />
                <path d="M10.2 10.2 13 13" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" />
            </label>
            <ul className="esi-os__tree">
              {rows.map((row) => (
                <li key={row.id} style={{ paddingLeft: `${row.depth * 14}px` }}>
                  <button
                    type="button"
                    className={doc === row.id ? "is-on" : ""}
                    aria-pressed={doc === row.id}
                    onClick={() => setDoc(row.id)}
                  >
                    <span>{row.label}</span>
                    <small>{row.count}</small>
                  </button>
                </li>
              ))}
              {rows.length === 0 ? <li className="esi-os__tree-empty">Nothing in this yard.</li> : null}
            </ul>
          </aside>

          <div className="esi-os__mainpane">
            <h2 id="esi-os-systems">Dashboard</h2>
            <p className="esi-os__subhead">All your fleets and permissions</p>
            <article className="esi-os__metric">
              <p>Executions</p>
              <div className="esi-os__metric-row">
                <strong>340</strong>
                <span>↑204%</span>
              </div>
            </article>
            <a className="esi-os__report" href="#chronicle">
              See Report <span aria-hidden="true">→</span>
            </a>
            <div className="esi-os__tabs">
              <h3>Executions</h3>
              <div role="tablist" aria-label="Executions">
                {["Workflows", "Permissions", "Telemetry"].map((name) => (
                  <button
                    key={name}
                    type="button"
                    role="tab"
                    aria-selected={tab === name}
                    className={tab === name ? "is-on" : ""}
                    onClick={() => setTab(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <label className="esi-os__search esi-os__search--wide">
              <span className="esi-os__sr">Search {tab}</span>
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
                <circle cx="7" cy="7" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.3" />
                <path d="M10.2 10.2 13 13" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
              </svg>
              <input placeholder="Search" aria-label={`Search ${tab}`} />
            </label>
            <div className="esi-os__blank" role="tabpanel">
              <p>{tab} for this yard will land here.</p>
            </div>
          </div>
        </div>
      </div>
      <p className="esi-os__sec-index">014</p>
    </section>
  );
}
