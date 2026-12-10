"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import "./hero-frame.css";

type Stamp = { wd: string; rest: string; year: string; iso: string } | null;

const TOOLS = ["Render", "Rotation", "Texture", "Polygons", "Points", "Intrude"] as const;

function p(extra: Record<string, string | number> = {}) {
  return {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.35,
    strokeLinejoin: "round" as const,
    strokeLinecap: "round" as const,
    ...extra,
  };
}

function FormIcon({ name }: { name: string }) {
  if (name === "cube") {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M12 3.2 20 7.4v8.2L12 20.2 4 15.6V7.4Z" {...p({ strokeWidth: 1.5 })} />
        <path d="M4 7.4 12 11.6 20 7.4M12 11.6v8.6" {...p({ strokeWidth: 1.5 })} />
      </svg>
    );
  }
  if (name === "circle") {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <ellipse cx="12" cy="12" rx="6.2" ry="5.4" {...p({ strokeWidth: 1.4 })} />
      </svg>
    );
  }
  if (name === "tri") {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M12 4.5 19.2 18.2H4.8Z" {...p({ strokeWidth: 1.4 })} />
      </svg>
    );
  }
  if (name === "cyl") {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <ellipse cx="12" cy="7" rx="5" ry="2.2" {...p({ strokeWidth: 1.4 })} />
        <path d="M7 7v9.2c0 1.2 2.2 2.3 5 2.3s5-1.1 5-2.3V7" {...p({ strokeWidth: 1.4 })} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <circle cx="8" cy="16" r="1.15" fill="currentColor" />
      <circle cx="12" cy="12" r="1.15" fill="currentColor" />
      <circle cx="16" cy="8" r="1.15" fill="currentColor" />
    </svg>
  );
}

function ToolIcon({ name }: { name: string }) {
  if (name === "Render") {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M8 6.2 13 3.6 18 6.2v5.6L13 14.4 8 11.8Z" {...p()} />
        <path d="M8 6.2 13 8.8 18 6.2M13 8.8v5.6" {...p()} />
        <path d="M5.2 9.2 9.2 7v4.6L5.2 13.8Z" {...p({ strokeWidth: 1.2 })} opacity="0.55" />
      </svg>
    );
  }
  if (name === "Rotation") {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M8.2 7.2 12 5.2l3.8 2v4L12 13.2 8.2 11.2Z" {...p({ strokeWidth: 1.45 })} />
        <path d="M4.6 16.2a6.2 6.2 0 0 0 10.6.4" {...p({ strokeWidth: 1.45 })} />
        <path d="m14.2 15.2.9 2.2-2.2-.2" {...p({ strokeWidth: 1.45 })} />
      </svg>
    );
  }
  if (name === "Texture") {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M12 3.4 19.4 7.2v8.6L12 19.6 4.6 15.8V7.2Z" {...p()} />
        <path d="M4.6 7.2 12 11 19.4 7.2M12 11v8.6M8.2 9.1v5.2M15.8 9.1v5.2" {...p()} />
      </svg>
    );
  }
  if (name === "Polygons") {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M12 4 18.6 7.6v7.2L12 18.4 5.4 14.8V7.6Z" {...p()} />
        <path d="M5.4 7.6 12 11.2 18.6 7.6M12 11.2v7.2" {...p()} />
      </svg>
    );
  }
  if (name === "Points") {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <circle cx="12" cy="4.2" r="1.15" fill="currentColor" />
        <circle cx="18.2" cy="7.6" r="1.15" fill="currentColor" />
        <circle cx="18.2" cy="14.6" r="1.15" fill="currentColor" />
        <circle cx="12" cy="18.2" r="1.15" fill="currentColor" />
        <circle cx="5.8" cy="14.6" r="1.15" fill="currentColor" />
        <circle cx="5.8" cy="7.6" r="1.15" fill="currentColor" />
        <circle cx="12" cy="11.2" r="1.05" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M12 4.2 18.2 7.6v6.8L12 18 5.8 14.4V7.6Z" {...p()} />
      <path d="M8.4 10.2h7.2v4.6H8.4Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function HeroFrame({
  stamp,
  onSearch,
  onMenu,
  menuRef,
}: {
  stamp: Stamp;
  onSearch: () => void;
  onMenu: () => void;
  menuRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const [join, setJoin] = useState(false);
  const [bright, setBright] = useState(72);
  const [shade, setShade] = useState(22);
  const [scale, setScale] = useState(1);
  const frameRef = useRef<HTMLElement>(null);
  const joinRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const apply = () => setScale(el.clientWidth / 1080);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (joinRef.current && !joinRef.current.contains(e.target as Node)) setJoin(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  return (
    <section className="hf" id="instrument" aria-label="Esi instrument" ref={frameRef}>
      <div className="hf__scale" style={{ transform: `scale(${scale})` }}>
        <div className="hf__sky" aria-hidden="true" />
        <div className="hf__grid" aria-hidden="true" />

        <p className="hf__date">
          {stamp ? (
            <time dateTime={stamp.iso}>
              <span>{stamp.wd}</span>
              <i className="hf__dash" aria-hidden="true" />
              <span>{stamp.rest}</span>
            </time>
          ) : (
            <span className="hf__ghost">Thu 10 December</span>
          )}
        </p>
        <p className="hf__year">{stamp?.year || "2026"}</p>

        <div className="hf__hc" ref={joinRef}>
          <button type="button" className="hf__pill" aria-expanded={join} aria-haspopup="menu" onClick={() => setJoin((v) => !v)}>
            Join us
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </button>
          {join ? (
            <div className="hf__drop" role="menu">
              <Link role="menuitem" href="/careers" onClick={() => setJoin(false)}>
                Careers
              </Link>
              <Link role="menuitem" href="/login" onClick={() => setJoin(false)}>
                Sign in
              </Link>
            </div>
          ) : null}
          <button type="button" className="hf__sq" aria-label="Search" onClick={onSearch}>
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="m15.4 15.4 4.6 4.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          <button ref={menuRef} type="button" className="hf__sq" aria-label="Menu" aria-expanded={false} onClick={onMenu}>
            <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <p className="hf__kicker" style={{ left: 108, top: 286 }}>
          Forms
        </p>
        <div className="hf__forms" aria-hidden="true">
          <FormIcon name="cube" />
          <FormIcon name="circle" />
          <FormIcon name="tri" />
          <FormIcon name="cyl" />
          <FormIcon name="dots" />
        </div>
        <p className="hf__kicker" style={{ left: 108, top: 392 }}>
          Tools
        </p>
        <div className="hf__tools" role="toolbar" aria-label="Tools">
          {TOOLS.map((name) => (
            <button key={name} type="button" className={name === "Rotation" ? "is-on" : ""} aria-pressed={name === "Rotation"}>
              <ToolIcon name={name} />
              <span>{name}</span>
            </button>
          ))}
        </div>

        <svg className="hf__cube" viewBox="0 0 260 300" aria-hidden="true">
          <g fill="none" stroke="#111" strokeLinejoin="round" strokeLinecap="round">
            <path strokeWidth="3.5" d="M130 6 250 70v146L130 292 10 216V70Z" />
            <path strokeWidth="1.55" d="M10 70 130 146 250 70M130 146v146M10 216 130 146 250 216" />
          </g>
        </svg>
        <div className="hf__shadow" style={{ opacity: 0.28 + shade / 280 }} aria-hidden="true" />
        <svg className="hf__orbit" viewBox="0 0 361 156" aria-hidden="true">
          <ellipse cx="180.5" cy="74" rx="170" ry="66" fill="none" stroke="#2a2a2a" strokeWidth="1.15" />
          <path d="M118 132a170 66 0 0 0 125 0" fill="none" stroke="#111" strokeWidth="5.2" strokeLinecap="round" />
        </svg>

        <svg className="hf__axis" viewBox="0 0 46 48" aria-hidden="true">
          <path d="M22 32 V8 M22 32 L8 44 M22 32 L40 40" fill="none" stroke="#222" strokeWidth="1.2" strokeLinecap="round" />
          <text x="16" y="8">Y</text>
          <text x="0" y="47">X</text>
          <text x="36" y="46">Z</text>
        </svg>
        <p className="hf__rotk">Rotation</p>
        <p className="hf__rotn">35°</p>

        <div className="hf__wins" aria-hidden="true">
          <span />
          <svg viewBox="0 0 14 14" width="13" height="13">
            <path d="M2 2 12 12M12 2 2 12" fill="none" stroke="#222" strokeWidth="1.25" strokeLinecap="round" />
          </svg>
        </div>
        <p className="hf__kicker hf__kicker--r">Lightning</p>
        <div className="hf__tiles" role="radiogroup" aria-label="Lightning">
          <button type="button" role="radio" aria-checked="true" className="hf__tile hf__tile--spot is-on">
            <i />
            <span>Spot</span>
          </button>
          <button type="button" role="radio" aria-checked="false" className="hf__tile hf__tile--area">
            <i />
            <span>Area</span>
          </button>
          <button type="button" role="radio" aria-checked="false" className="hf__tile hf__tile--target">
            <i />
            <span>Target</span>
          </button>
          <button type="button" role="radio" aria-checked="false" className="hf__tile hf__tile--sun">
            <i />
            <span>Sun</span>
          </button>
        </div>
        <label className="hf__slider hf__slider--b">
          <span>Brightness</span>
          <input type="range" min={0} max={100} value={bright} aria-valuetext={`${bright} percent`} onChange={(e) => setBright(Number(e.target.value))} />
        </label>
        <label className="hf__slider hf__slider--s">
          <span>Shadow Density</span>
          <input type="range" min={0} max={100} value={shade} aria-valuetext={`${shade} percent`} onChange={(e) => setShade(Number(e.target.value))} />
        </label>

        <a className="hf__mark" href="#instrument" aria-label="Esi">
          <span>E</span>
          <span>S</span>
          <span>
            I<b />
          </span>
        </a>
        <p className="hf__index">013</p>
      </div>
    </section>
  );
}
