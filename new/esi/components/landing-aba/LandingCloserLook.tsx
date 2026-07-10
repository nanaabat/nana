"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LandingAppleLead } from "@/components/landing-aba/LandingAppleLead";
import { CloserSketchPreview } from "@/components/landing-aba/closer-look/CloserSketchPreview";
import { CloserStage } from "@/components/landing-aba/closer-look/CloserStage";
import {
  CLOSER_FEATURES,
  CLOSER_IDS,
  type CloserFeature,
  type CloserId,
  type CloserTone,
} from "@/components/landing-aba/closer-look/closer-look-data";

function PlusIcon() {
  return (
    <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden>
      <line x1="2" y1="6" x2="10" y2="6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="6" y1="2" x2="6" y2="10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function CloserNav({
  active,
  expanded,
  onSelect,
  onStep,
}: {
  active: CloserId;
  expanded: CloserId | null;
  onSelect: (id: CloserId) => void;
  onStep: (dir: -1 | 1) => void;
}) {
  return (
    <div className="esi-closer-apple__nav-overlay">
      <div className="esi-closer-apple__nav-row">
        <div className="esi-closer-apple__arrows">
          <button
            type="button"
            className={`esi-closer-apple__arrow esi-closer-apple__glass-bubble`}
            aria-label="Previous feature"
            onClick={() => onStep(-1)}
          >
            <svg viewBox="0 0 12 8" className="h-2.5 w-3" aria-hidden>
              <path
                d="M1 6 L6 1 L11 6"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <button
            type="button"
            className={`esi-closer-apple__arrow esi-closer-apple__glass-bubble`}
            aria-label="Next feature"
            onClick={() => onStep(1)}
          >
            <svg viewBox="0 0 12 8" className="h-2.5 w-3" aria-hidden>
              <path
                d="M1 2 L6 7 L11 2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        <nav className="esi-closer-apple__nav-main" aria-label="Esi tools">
          <ul className="esi-closer-apple__chips" role="tablist">
            {CLOSER_FEATURES.map((chip) => {
              const isActive = chip.id === active;
              const isExpanded = chip.id === expanded;
              const bubble = " esi-closer-apple__glass-bubble";

              return (
                <li key={chip.id} className="esi-closer-apple__chip-item">
                  {isActive && isExpanded ? (
                    <button
                      type="button"
                      className={`esi-closer-apple__chip-expand${bubble}`}
                      role="tab"
                      aria-selected
                      aria-expanded
                      aria-controls="closer-apple-stage"
                      onClick={() => onSelect(chip.id)}
                    >
                      <div className="esi-closer-apple__chip-expand-head">
                        <span className={`esi-closer-apple__chip-icon is-active${bubble}`} aria-hidden>
                          <span className="esi-closer-apple__chip-bullet" />
                        </span>
                        <span className="esi-closer-apple__chip-expand-label">{chip.label}</span>
                      </div>
                      <div className="esi-closer-apple__chip-expand-cad">
                        <CloserSketchPreview id={chip.id} />
                      </div>
                      <p className="esi-closer-apple__chip-expand-copy">
                        <strong>{chip.title}</strong> {chip.body}
                      </p>
                    </button>
                  ) : (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-expanded={false}
                      aria-controls="closer-apple-stage"
                      onClick={() => onSelect(chip.id)}
                      className={`esi-closer-apple__chip${bubble}${isActive ? " is-active" : ""}`}
                    >
                      <span className={`esi-closer-apple__chip-icon${isActive ? " is-active" : ""}${bubble}`} aria-hidden>
                        {isActive ? <span className="esi-closer-apple__chip-bullet" /> : <PlusIcon />}
                      </span>
                      <span>{chip.label}</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}

export function LandingCloserLook() {
  const [active, setActive] = useState<CloserId>("capture");
  const [expanded, setExpanded] = useState<CloserId | null>("capture");
  const [tone] = useState<CloserTone>("light");
  const prevRef = useRef<CloserId>("capture");

  const activeFeature: CloserFeature = CLOSER_FEATURES.find((f) => f.id === active)!;
  const activeIndex = CLOSER_IDS.indexOf(active);
  const framed = activeFeature.layout === "framed";

  const select = useCallback((id: CloserId) => {
    if (id === active) {
      setExpanded((prev) => (prev === id ? null : id));
      return;
    }
    if (id !== prevRef.current) prevRef.current = id;
    setActive(id);
    setExpanded(id);
  }, [active]);

  const step = useCallback(
    (dir: -1 | 1) => {
      const next = CLOSER_IDS[(activeIndex + dir + CLOSER_IDS.length) % CLOSER_IDS.length]!;
      if (next !== prevRef.current) prevRef.current = next;
      setActive(next);
      setExpanded(next);
    },
    [activeIndex],
  );

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (hash !== "closer") return;
    const tool = new URLSearchParams(window.location.search).get("tool") as CloserId | null;
    if (tool && CLOSER_IDS.includes(tool)) select(tool);
  }, [select]);

  const nav = <CloserNav active={active} expanded={expanded} onSelect={select} onStep={step} />;

  return (
    <section className="esi-landing__closer esi-closer-apple" id="closer" aria-label="Explore Esi tools">
      <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
        <div className="esi-landing__section-intro">
          <LandingAppleLead
            strong="Take a closer look."
            soft="Every tool in the Chronicle. Zoom in, explore, and see how your project evolves."
          />
        </div>

        <div
          className={`esi-closer-apple__shell esi-closer-apple__shell--${activeFeature.layout}`}
          data-tone={tone}
        >
          {framed ? nav : null}

          <div
            className="esi-closer-apple__visual"
            id="closer-apple-stage"
            role="tabpanel"
            data-active={active}
            data-layout={activeFeature.layout}
            data-tone={tone}
          >
            <CloserStage
              active={active}
              camera={activeFeature.camera}
              focus={activeFeature.focus}
              tone={tone}
            />
          </div>

          {!framed ? nav : null}
        </div>
      </div>
    </section>
  );
}
