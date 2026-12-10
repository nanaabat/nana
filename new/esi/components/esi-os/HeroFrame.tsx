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
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <path d="M12 3 19.5 7v8.5L12 20 4.5 15.5V7Z" fill="#1a1a1a" />
        <path d="M12 3 19.5 7 12 11 4.5 7Z" fill="#4a4a4a" />
        <path d="M12 11v9" stroke="#fff" strokeWidth="1.2" />
      </svg>
    );
  }
  if (name === "circle") {
    return (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <ellipse cx="12" cy="12" rx="6.4" ry="5.6" fill="none" stroke="#8a9096" strokeWidth="2.2" />
      </svg>
    );
  }
  if (name === "tri") {
    return (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <path d="M12 4.2 19.4 18.4H4.6Z" fill="none" stroke="#8a9096" strokeWidth="2.2" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === "cyl") {
    return (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <ellipse cx="12" cy="7.2" rx="5.2" ry="2.3" fill="none" stroke="#8a9096" strokeWidth="2" />
        <path d="M6.8 7.2v8.6c0 1.3 2.3 2.4 5.2 2.4s5.2-1.1 5.2-2.4V7.2" fill="none" stroke="#8a9096" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <circle cx="7.5" cy="16.5" r="1.6" fill="#8a9096" />
      <circle cx="12" cy="12" r="1.6" fill="#8a9096" />
      <circle cx="16.5" cy="7.5" r="1.6" fill="#8a9096" />
    </svg>
  );
}

function ToolIcon({ name }: { name: string }) {
  const cube = "M7 8.2 12 5.4 17 8.2v5.6L12 16.6 7 13.8Z";
  if (name === "Render") {
    return (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <path d="M5 10.2 9 8v4.4L5 14.6Z" fill="currentColor" opacity="0.35" />
        <path d={cube} fill="currentColor" />
        <path d="M7 8.2 12 11 17 8.2M12 11v5.6" stroke="#fff" strokeWidth="1.1" />
      </svg>
    );
  }
  if (name === "Rotation") {
    return (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <path d="M8 7.4 12 5.2l4 2.2v4.4L12 14.2 8 12Z" fill="currentColor" />
        <path d="M4.2 16.4a6.4 6.4 0 0 0 11.2.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="m14.2 15.2 1.2 2.4-2.4 0" fill="currentColor" />
      </svg>
    );
  }
  if (name === "Texture") {
    return (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <path d={cube} fill="currentColor" />
        <path d="M7 8.2 12 11 17 8.2M12 11v5.6M9.2 9.4v3.6M14.8 9.4v3.6" stroke="#fff" strokeWidth="1.15" />
      </svg>
    );
  }
  if (name === "Polygons") {
    return (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        <path d="M12 4.2 18.4 7.8v7.2L12 18.6 5.6 15V7.8Z" fill="currentColor" />
        <path d="M5.6 7.8 12 11.4 18.4 7.8M12 11.4v7.2" stroke="#fff" strokeWidth="1.2" />
      </svg>
    );
  }
  if (name === "Points") {
    return (
      <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
        {[[12, 4.4], [17.6, 7.6], [17.6, 14.2], [12, 17.6], [6.4, 14.2], [6.4, 7.6], [12, 11]].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.7" fill="currentColor" />
        ))}
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path d="M12 4.4 18 7.6v6.6L12 17.6 6 14.2V7.6Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M8.2 10.4h7.6v4.2H8.2Z" fill="currentColor" />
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

        <svg className="hf__geom" viewBox="0 0 1080 1080" aria-hidden="true">
          <defs>
            <radialGradient id="hf-sh" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(30,36,42,0.45)" />
              <stop offset="70%" stopColor="rgba(30,36,42,0)" />
            </radialGradient>
          </defs>
          <defs>
            <radialGradient id="hf-floor" cx="50%" cy="42%" r="55%">
              <stop offset="0%" stopColor="rgba(40,48,56,0.28)" />
              <stop offset="55%" stopColor="rgba(40,48,56,0.08)" />
              <stop offset="100%" stopColor="rgba(40,48,56,0)" />
            </radialGradient>
          </defs>
          <ellipse cx="560" cy="660" rx="230" ry="72" fill="url(#hf-floor)" />
          <path d="M330 640 A230 72 0 0 1 790 640" fill="none" stroke="#3a3a3a" strokeWidth="1.15" opacity="0.35" />
          <path d="M468 708 A230 72 0 0 0 652 708" fill="none" stroke="#111" strokeWidth="6.5" strokeLinecap="round" />
          <ellipse cx="556" cy="620" rx="84" ry="24" fill="url(#hf-sh)" opacity={0.85 + shade / 500} />
          <g fill="none" strokeLinejoin="round" strokeLinecap="round">
            <path stroke="#111" strokeWidth="5.2" d="M556 350 L436 432 V576 L556 644 L683 572 V430 Z" />
            <path stroke="#111" strokeWidth="5" d="M556 500 V644" />
            <path stroke="#6d6d6d" strokeWidth="1.2" d="M556 350 V500" />
            <path stroke="#5c5c5c" strokeWidth="1.2" d="M436 432 L556 500 L683 430" />
            <path stroke="#8d8d8d" strokeWidth="1.15" d="M556 500 L436 576 M556 500 L683 572" />
          </g>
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
          ESI
        </a>
        <p className="hf__index">013</p>
      </div>
    </section>
  );
}
