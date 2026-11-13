"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import "./ooo-engine.css";

const MODES = [
  {
    id: "remember",
    index: "01",
    label: "REMEMBER",
    headline: "Every change has a place.",
    description: "OOO preserves the history of how physical designs evolve.",
  },
  {
    id: "rewind",
    index: "02",
    label: "REWIND",
    headline: "Go back without starting over.",
    description: "Return to an earlier design state without losing what came after.",
  },
  {
    id: "branch",
    index: "03",
    label: "BRANCH",
    headline: "Try another direction.",
    description: "Explore alternatives while keeping the original design history.",
  },
  {
    id: "replay",
    index: "04",
    label: "REPLAY",
    headline: "Rebuild the journey.",
    description: "Reconstruct earlier design states from their recorded history.",
  },
] as const;

type ModeId = (typeof MODES)[number]["id"];

const SPINE = [
  { id: "v01", x: 118, y: 248 },
  { id: "v02", x: 206, y: 186 },
  { id: "v03", x: 298, y: 214 },
  { id: "v04", x: 386, y: 148 },
  { id: "v05", x: 478, y: 196 },
] as const;

const ALT = [
  { id: "v04a", x: 386, y: 148 },
  { id: "v05a", x: 468, y: 262 },
  { id: "v06a", x: 556, y: 228 },
] as const;

function edge(a: { x: number; y: number }, b: { x: number; y: number }, key: string, index: number) {
  return (
    <line
      key={key}
      className="esi-ooo-engine__edge"
      x1={a.x}
      y1={a.y}
      x2={b.x}
      y2={b.y}
      style={{ ["--i" as string]: index }}
    />
  );
}

function node(point: { id: string; x: number; y: number }, index: number, active = false) {
  return (
    <g key={point.id} className={`esi-ooo-engine__node${active ? " is-active" : ""}`} style={{ ["--i" as string]: index }}>
      <circle cx={point.x} cy={point.y} r={active ? 8 : 5.5} />
      <text x={point.x} y={point.y - 16}>
        {point.id}
      </text>
    </g>
  );
}

function Rings() {
  return (
    <g className="esi-ooo-engine__rings" aria-hidden="true">
      <ellipse cx="320" cy="210" rx="210" ry="78" />
      <ellipse cx="320" cy="210" rx="150" ry="112" />
      <ellipse cx="320" cy="210" rx="78" ry="150" />
      <path d="M320 48 V372 M108 210 H532" />
    </g>
  );
}

function Scene({ mode }: { mode: ModeId }) {
  const spineEdges = SPINE.slice(1).map((point, index) => edge(SPINE[index], point, `s${index}`, index));
  if (mode === "remember" || mode === "replay") {
    return (
      <g key={mode} className={`esi-ooo-engine__graph esi-ooo-engine__graph--${mode}`}>
        {spineEdges}
        {mode === "replay" ? (
          <circle className="esi-ooo-engine__cursor esi-ooo-engine__cursor--forward" r="11" />
        ) : null}
        {SPINE.map((point, index) => node(point, index, mode === "replay" && index === SPINE.length - 1))}
      </g>
    );
  }
  if (mode === "rewind") {
    return (
      <g key={mode} className="esi-ooo-engine__graph esi-ooo-engine__graph--rewind">
        {spineEdges}
        <circle className="esi-ooo-engine__cursor esi-ooo-engine__cursor--back" r="11" />
        {SPINE.map((point, index) => node(point, index, index === 1))}
      </g>
    );
  }
  return (
    <g key={mode} className="esi-ooo-engine__graph esi-ooo-engine__graph--branch">
      {spineEdges}
      {ALT.slice(1).map((point, index) => edge(ALT[index], point, `a${index}`, index + SPINE.length))}
      {SPINE.map((point, index) => node(point, index, false))}
      {ALT.slice(1).map((point, index) => node(point, index + SPINE.length, index === ALT.length - 2))}
    </g>
  );
}

export function OooEnginePage() {
  const [mode, setMode] = useState<ModeId>("remember");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = MODES.find((item) => item.id === mode) ?? MODES[0];

  const select = (index: number) => {
    const next = MODES[(index + MODES.length) % MODES.length];
    setMode(next.id);
    tabs.current[MODES.indexOf(next)]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = MODES.findIndex((item) => item.id === mode);
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      select(index + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      select(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      select(0);
    } else if (event.key === "End") {
      event.preventDefault();
      select(MODES.length - 1);
    }
  };

  return (
    <article className="esi-ooo-engine">
      <header className="esi-ooo-engine__hero">
        <p className="esi-ooo-engine__eyebrow">THE ENGINE BEHIND DOUD</p>
        <p className="esi-ooo-engine__identity">Memory for physical creation.</p>
        <p className="esi-ooo-engine__support">What you make should remember how it became.</p>
        <h1 id="ooo-mode-title" className="esi-ooo-engine__headline">
          {current.headline}
        </h1>
        <p className="esi-ooo-engine__description">{current.description}</p>
      </header>

      <div className="esi-ooo-engine__stage">
        <svg className="esi-ooo-engine__scene" data-mode={mode} viewBox="0 0 640 420" role="img">
          <title>{current.headline}</title>
          <Rings />
          <Scene mode={mode} />
        </svg>
      </div>

      <div
        className="esi-ooo-engine__modes"
        role="tablist"
        aria-label="OOO capabilities"
        onKeyDown={onKeyDown}
      >
        {MODES.map((item, index) => {
          const selected = item.id === mode;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`ooo-tab-${item.id}`}
              aria-selected={selected}
              aria-controls="ooo-mode-title"
              tabIndex={selected ? 0 : -1}
              className="esi-ooo-engine__mode"
              onClick={() => setMode(item.id)}
            >
              <span className="esi-ooo-engine__mode-index">{item.index}</span>
              {item.label}
            </button>
          );
        })}
      </div>

      <section className="esi-ooo-engine__close" aria-labelledby="ooo-close-title">
        <h2 id="ooo-close-title">Doud is what you meet. OOO is what remembers.</h2>
        <p>
          Doud helps you develop and refine physical designs. OOO preserves their computational
          history, making it possible to revisit, compare, branch, and replay earlier states.
        </p>
        <Link href="/#hey-doud" className="esi-landing__begin group">
          <span className="esi-landing__begin-bracket" aria-hidden>
            [
          </span>
          <span className="esi-landing__begin-label">Meet Doud</span>
          <span className="esi-landing__begin-bracket" aria-hidden>
            ]
          </span>
        </Link>
      </section>
    </article>
  );
}
