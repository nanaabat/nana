"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChronicleBoard } from "@/components/esi-os/ChronicleBoard";
import { FieldBoard } from "@/components/esi-os/FieldBoard";
import { SystemsBoard } from "@/components/esi-os/SystemsBoard";
import "./esi-os.css";

const NAV = [
  { id: "instrument", label: "Instrument", idx: "00", tool: "rotation" },
  { id: "systems", label: "Systems", idx: "01", tool: "devices" },
  { id: "chronicle", label: "Chronicle", idx: "02", tool: "actuate" },
  { id: "field", label: "Field", idx: "03", tool: "surfaces" },
] as const;

const TOOLS = [
  { id: "devices", label: "Devices", target: "systems" },
  { id: "rotation", label: "Rotation", target: "instrument" },
  { id: "surfaces", label: "Surfaces", target: "field" },
  { id: "meshes", label: "Meshes", target: "systems" },
  { id: "points", label: "Points", target: "chronicle" },
  { id: "actuate", label: "Actuate", target: "chronicle" },
] as const;

const LIGHTS = ["Spot", "Area", "Target", "Sun"] as const;

type StampParts = { wd: string; rest: string; year: string; iso: string };

function readStamp(): StampParts {
  const now = new Date();
  const iso = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const day = new Intl.DateTimeFormat("en-US", { day: "numeric" }).format(now);
  const month = new Intl.DateTimeFormat("en-US", { month: "long" }).format(now);
  return {
    wd: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(now),
    rest: `${day} ${month}`,
    year: new Intl.DateTimeFormat("en-US", { year: "numeric" }).format(now),
    iso,
  };
}

function prefersReduced() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function Chevron() {
  return (
    <svg className="esi-os__chev" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path d="M3.5 6 8 10.5 12.5 6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M15.4 15.4 20 20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M6 6 18 18M18 6 6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function FormIcons() {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.2, strokeLinejoin: "round" as const };
  return (
    <div className="esi-os__forms" aria-hidden="true">
      <svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 2.2 13 5v6L8 13.8 3 11V5Z" {...common} /><path d="M3 5 8 8l5-3M8 8v5.8" {...common} /></svg>
      <svg viewBox="0 0 16 16" width="16" height="16"><circle cx="8" cy="8" r="4.2" {...common} /></svg>
      <svg viewBox="0 0 16 16" width="16" height="16"><path d="M8 3.2 13 12.4H3Z" {...common} /></svg>
      <svg viewBox="0 0 16 16" width="16" height="16"><ellipse cx="8" cy="4.6" rx="3.2" ry="1.5" {...common} /><path d="M4.8 4.6v6.2c0 .9 1.4 1.6 3.2 1.6s3.2-.7 3.2-1.6V4.6" {...common} /></svg>
      <svg viewBox="0 0 16 16" width="16" height="16"><circle cx="5" cy="11" r="0.9" fill="currentColor" /><circle cx="8" cy="8" r="0.9" fill="currentColor" /><circle cx="11" cy="5" r="0.9" fill="currentColor" /></svg>
    </div>
  );
}

function ToolGlyph({ id }: { id: string }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.2, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  if (id === "devices") {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d="M3.2 6.2 6.4 4.6 9.6 6.2v3.4L6.4 11.2 3.2 9.6Z" {...p} />
        <path d="M6.6 4.4 9.8 2.8 13 4.4v3.4L9.8 9.4" {...p} />
      </svg>
    );
  }
  if (id === "rotation") {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d="M4.4 5 8 3.1l3.6 1.9v3.8L8 10.7 4.4 8.8Z" {...p} />
        <path d="M4.4 5 8 6.9 11.6 5M8 6.9v3.8" {...p} />
        <path d="M2.2 13.1h7.2" {...p} />
        <path d="M7.8 11.6 9.6 13.1 7.8 14.6" {...p} />
      </svg>
    );
  }
  if (id === "surfaces") {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d="M8 2.2 13.2 5v6L8 13.8 2.8 11V5Z" {...p} />
        <path d="M2.8 5 8 7.8 13.2 5M8 7.8v6M5.2 6.3v3.6M10.8 6.3v3.6" {...p} />
      </svg>
    );
  }
  if (id === "meshes") {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d="M8 2.4 12.8 5v6L8 13.6 3.2 11V5Z" {...p} />
        <path d="M3.2 5 8 7.6 12.8 5M8 7.6V13.6" {...p} />
      </svg>
    );
  }
  if (id === "points") {
    return (
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <circle cx="8" cy="3.2" r="1" fill="currentColor" />
        <circle cx="12.2" cy="5.4" r="1" fill="currentColor" />
        <circle cx="12.2" cy="10.6" r="1" fill="currentColor" />
        <circle cx="8" cy="12.8" r="1" fill="currentColor" />
        <circle cx="3.8" cy="10.6" r="1" fill="currentColor" />
        <circle cx="3.8" cy="5.4" r="1" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M8 2.6 12.4 5v5.2L8 13 3.6 10.2V5Z" {...p} />
      <path d="M8 6.4v2.8M6.7 7.8h2.6" {...p} />
    </svg>
  );
}

function Cube() {
  return (
    <svg className="esi-os__cube" viewBox="0 0 240 268" aria-hidden="true">
      <g fill="none" stroke="#111" strokeLinejoin="round" strokeLinecap="round">
        <path strokeWidth="3.4" d="M120 6 226 68v124L120 258 14 192V68Z" />
        <path strokeWidth="1.65" d="M14 68 120 130l106-62M120 130v128M14 192 120 130l106 62" />
      </g>
    </svg>
  );
}

function Orbit() {
  return (
    <svg className="esi-os__orbit" viewBox="0 0 460 150" aria-hidden="true">
      <ellipse cx="230" cy="78" rx="200" ry="54" fill="none" stroke="#2c2c2c" strokeWidth="1.15" />
      <path d="M168 128a200 54 0 0 0 124 0" fill="none" stroke="#111" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

function Axis() {
  return (
    <svg className="esi-os__axis" viewBox="0 0 42 44" aria-hidden="true">
      <path d="M20 30 V6 M20 30 L6 40 M20 30 L36 38" fill="none" stroke="currentColor" strokeWidth="1.15" strokeLinecap="round" />
      <text x="16" y="6">Y</text>
      <text x="0" y="44">X</text>
      <text x="32" y="43">Z</text>
    </svg>
  );
}

export function EsiOsPage() {
  const [stamp, setStamp] = useState<StampParts | null>(null);
  const [join, setJoin] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState("instrument");
  const [tool, setTool] = useState("rotation");
  const [light, setLight] = useState<(typeof LIGHTS)[number]>("Spot");
  const [bright, setBright] = useState(82);
  const [shade, setShade] = useState(16);
  const [ink, setInk] = useState<"dark" | "light">("dark");
  const [mounted, setMounted] = useState(false);
  const joinRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const searchId = useId();

  useEffect(() => {
    setMounted(true);
    setStamp(readStamp());
  }, []);

  const closeAll = useCallback(() => {
    setJoin(false);
    setMenu(false);
    setSearch(false);
  }, []);

  const go = useCallback(
    (id: string) => {
      closeAll();
      setQuery("");
      const el = document.getElementById(id);
      if (!el) return;
      el.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth" });
    },
    [closeAll],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeAll();
        menuButtonRef.current?.focus();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setJoin(false);
        setSearch(true);
      }
    };
    const onDown = (e: MouseEvent) => {
      if (joinRef.current && !joinRef.current.contains(e.target as Node)) setJoin(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [closeAll]);

  useEffect(() => {
    document.documentElement.style.overflow = menu || search ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [menu, search]);

  useEffect(() => {
    if (!search) return;
    const t = window.setTimeout(() => searchRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!menu || !menuRef.current) return;
    const root = menuRef.current;
    const nodes = () => [...root.querySelectorAll<HTMLElement>("a,button")];
    nodes()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const list = nodes();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    root.addEventListener("keydown", onKey);
    return () => root.removeEventListener("keydown", onKey);
  }, [menu]);

  useEffect(() => {
    const els = NAV.map((item) => document.getElementById(item.id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const id = vis[0]?.target.id;
        if (!id) return;
        setCurrent(id);
        const match = NAV.find((item) => item.id === id);
        if (match) setTool(match.tool);
        setInk(id === "field" ? "light" : "dark");
      },
      { threshold: [0.28, 0.5, 0.72] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const results = useMemo(() => {
    if (!mounted || !search) return [] as { id: string; title: string; snip: string }[];
    const hits = NAV.map((item) => {
      const el = document.getElementById(item.id);
      const text = (el?.innerText || item.label).replace(/\s+/g, " ").trim();
      return { id: item.id, title: item.label, text };
    });
    const q = query.trim().toLowerCase();
    const clip = (text: string) => (text.length > 110 ? `${text.slice(0, 107).trim()}...` : text);
    if (!q) return hits.map((hit) => ({ id: hit.id, title: hit.title, snip: clip(hit.text) }));
    return hits
      .filter((hit) => `${hit.title} ${hit.text}`.toLowerCase().includes(q))
      .map((hit) => {
        const at = hit.text.toLowerCase().indexOf(q);
        const start = Math.max(0, at - 24);
        const raw = hit.text.slice(start, start + 110).trim();
        return { id: hit.id, title: hit.title, snip: `${start > 0 ? "..." : ""}${raw}` };
      });
  }, [mounted, query, search]);

  const wash = Math.max(-0.08, Math.min(0.18, (bright - 82) * 0.004));
  const shadowOpacity = Math.max(0.12, Math.min(0.7, 0.34 + (shade - 16) * 0.012));

  return (
    <div className="esi-os" data-ink={ink}>
      <a className="esi-os__skip" href="#instrument">
        Skip to content
      </a>
      <header className="esi-os__nav">
        <p className="esi-os__stamp">
          {stamp ? (
            <time dateTime={stamp.iso}>
              <span>{stamp.wd}</span>
              <span className="esi-os__rule" aria-hidden="true" />
              <span>{stamp.rest}</span>
            </time>
          ) : (
            <span className="esi-os__stamp-ghost">Thu 10 December</span>
          )}
        </p>
        <div className="esi-os__cluster">
          <div className="esi-os__hc">
            <div className="esi-os__join" ref={joinRef}>
              <button
                type="button"
                className="esi-os__pill"
                aria-expanded={join}
                aria-haspopup="menu"
                onClick={() => setJoin((open) => !open)}
              >
                <span>Join us</span>
                <Chevron />
              </button>
              {join ? (
                <div className="esi-os__drop" role="menu">
                  <Link role="menuitem" href="/careers" onClick={() => setJoin(false)}>
                    Careers
                    <small>Open roles</small>
                  </Link>
                  <Link role="menuitem" href="/login" onClick={() => setJoin(false)}>
                    Sign in
                  </Link>
                </div>
              ) : null}
            </div>
            <button
              type="button"
              className="esi-os__sq"
              aria-label="Search"
              onClick={() => {
                setJoin(false);
                setSearch(true);
              }}
            >
              <SearchIcon />
            </button>
            <button
              ref={menuButtonRef}
              type="button"
              className="esi-os__sq"
              aria-label="Menu"
              aria-expanded={menu}
              onClick={() => {
                setJoin(false);
                setMenu(true);
              }}
            >
              <MenuIcon />
            </button>
          </div>
          <p className="esi-os__year">{stamp?.year ?? ""}</p>
        </div>
      </header>

      <main id="main">
        <section
          className="esi-os__stage"
          id="instrument"
          aria-labelledby="esi-os-title"
          style={{ ["--wash" as string]: String(wash), ["--shade" as string]: String(shadowOpacity) }}
        >
          <div className="esi-os__sky" aria-hidden="true" />
          <div className="esi-os__grid" aria-hidden="true" />
          <div className="esi-os__wash" aria-hidden="true" />
          <div className="esi-os__lede">
            <h1 id="esi-os-title">Esi</h1>
            <p>The operating system for physical systems.</p>
            <p>Making the physical world programmable, intelligent and coordinated.</p>
          </div>
          <div className="esi-os__stage-grid">
            <div className="esi-os__rail">
              <p className="esi-os__kicker">Forms</p>
              <FormIcons />
              <p className="esi-os__kicker">Tools</p>
              <div className="esi-os__tools" role="toolbar" aria-label="Tools">
                {TOOLS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="esi-os__tool"
                    aria-pressed={tool === item.id}
                    onClick={() => {
                      setTool(item.id);
                      go(item.target);
                    }}
                  >
                    <ToolGlyph id={item.id} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="esi-os__center">
              <div className="esi-os__model">
                <Cube />
                <div className="esi-os__shadow" aria-hidden="true" />
                <Orbit />
              </div>
              <div className="esi-os__readout">
                <Axis />
                <div>
                  <p className="esi-os__readout-k">Rotation</p>
                  <p className="esi-os__readout-n">35°</p>
                </div>
              </div>
            </div>

            <div className="esi-os__board">
              <div className="esi-os__wins" aria-hidden="true">
                <span className="esi-os__win-min" />
                <svg viewBox="0 0 14 14" width="13" height="13">
                  <path d="M2 2 12 12M12 2 2 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
                </svg>
              </div>
              <p className="esi-os__kicker" id="esi-os-light">Lightning</p>
              <div className="esi-os__tiles" role="radiogroup" aria-labelledby="esi-os-light">
                {LIGHTS.map((name) => (
                  <button
                    key={name}
                    type="button"
                    role="radio"
                    aria-checked={light === name}
                    className={`esi-os__tile esi-os__tile--${name.toLowerCase()}${light === name ? " is-on" : ""}`}
                    onClick={() => setLight(name)}
                  >
                    <span className="esi-os__tile-glyph" aria-hidden="true" />
                    <span className="esi-os__tile-label">{name}</span>
                  </button>
                ))}
              </div>
              <label className="esi-os__meter">
                <span>Brightness</span>
                <input
                  className="esi-os__slider"
                  type="range"
                  min={0}
                  max={100}
                  value={bright}
                  onChange={(e) => setBright(Number(e.target.value))}
                  aria-valuetext={`${bright} percent`}
                />
              </label>
              <label className="esi-os__meter">
                <span>Shadow Density</span>
                <input
                  className="esi-os__slider"
                  type="range"
                  min={0}
                  max={100}
                  value={shade}
                  onChange={(e) => setShade(Number(e.target.value))}
                  aria-valuetext={`${shade} percent`}
                />
              </label>
            </div>
          </div>
          <div className="esi-os__stage-foot">
            <a className="esi-os__mark" href="#instrument" aria-label="Esi">
              <span>E</span>
              <span>S</span>
              <span className="esi-os__mark-last">
                I<i />
              </span>
            </a>
            <p className="esi-os__index">013</p>
          </div>
        </section>

        <SystemsBoard />
        <ChronicleBoard />
        <FieldBoard />
      </main>

      {mounted && search
        ? createPortal(
            <div
              className="esi-os esi-os--portal esi-os__so"
              role="dialog"
              aria-modal="true"
              aria-label="Search"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setSearch(false);
              }}
            >
              <div className="esi-os__so-box">
                <div className="esi-os__so-bar">
                  <SearchIcon />
                  <input
                    ref={searchRef}
                    id={searchId}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search Esi"
                    aria-label="Search Esi"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && results[0]) go(results[0].id);
                    }}
                  />
                  <button type="button" className="esi-os__so-close" aria-label="Close search" onClick={() => setSearch(false)}>
                    <CloseIcon />
                  </button>
                </div>
                <ul className="esi-os__so-list">
                  {results.length ? (
                    results.map((hit) => (
                      <li key={hit.id}>
                        <button type="button" onClick={() => go(hit.id)}>
                          <strong>{hit.title}</strong>
                          <span>{hit.snip}</span>
                        </button>
                      </li>
                    ))
                  ) : (
                    <li className="esi-os__so-none">Nothing found.</li>
                  )}
                </ul>
              </div>
            </div>,
            document.body,
          )
        : null}

      {mounted && menu
        ? createPortal(
            <div
              ref={menuRef}
              className="esi-os esi-os--portal esi-os__mo"
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
            >
              <div className="esi-os__mo-top">
                <a
                  href="#instrument"
                  className="esi-os__mark esi-os__mark--menu"
                  aria-label="Esi"
                  onClick={(e) => {
                    e.preventDefault();
                    go("instrument");
                  }}
                >
                  <span>E</span>
                  <span>S</span>
                  <span className="esi-os__mark-last">
                    I<i />
                  </span>
                </a>
                <button
                  type="button"
                  className="esi-os__mo-close"
                  aria-label="Close menu"
                  onClick={() => {
                    setMenu(false);
                    menuButtonRef.current?.focus();
                  }}
                >
                  <CloseIcon />
                </button>
              </div>
              <nav className="esi-os__mo-nav" aria-label="Sections">
                {NAV.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className={item.id === current ? "is-current" : ""}
                    aria-current={item.id === current ? "location" : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      go(item.id);
                    }}
                  >
                    <span className="esi-os__mo-idx">{item.idx}</span>
                    <span>{item.label}</span>
                  </a>
                ))}
                <Link href="/careers" className="esi-os__mo-join" onClick={() => closeAll()}>
                  Join us
                </Link>
              </nav>
              <div className="esi-os__mo-foot">
                <Link href="/careers" onClick={() => closeAll()}>
                  Careers
                </Link>
                <span>Making the physical world programmable, intelligent and coordinated.</span>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
