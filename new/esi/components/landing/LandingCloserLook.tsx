"use client";

import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import {
  BranchScene,
  CaptureScene,
  CollaborateScene,
  CompareScene,
  MachineScene,
  MergeScene,
  RestoreScene,
} from "@/components/landing/LandingCloserScenes";

type ChipId =
  | "capture"
  | "collaborate"
  | "branch"
  | "merge"
  | "compare"
  | "restore"
  | "machine";

const CHIPS: { id: ChipId; label: string; title: string }[] = [
  { id: "capture", label: "Capture", title: "Every save captured on the timeline" },
  { id: "collaborate", label: "Together", title: "Same file, live on both screens" },
  { id: "branch", label: "Branch", title: "Two directions, one vault" },
  { id: "merge", label: "Combine", title: "Merge both updates or keep both" },
  { id: "compare", label: "Compare", title: "Two versions, diff aligned" },
  { id: "restore", label: "Restore", title: "Jump to any save" },
  { id: "machine", label: "Time machine", title: "Scrub every version" },
];

const SCENE: Record<ChipId, () => ReactElement> = {
  capture: CaptureScene,
  collaborate: CollaborateScene,
  branch: BranchScene,
  merge: MergeScene,
  compare: CompareScene,
  restore: RestoreScene,
  machine: MachineScene,
};

export function LandingCloserLook() {
  const [active, setActive] = useState<ChipId>("capture");
  const [sceneKey, setSceneKey] = useState(0);
  const prevRef = useRef<ChipId>("capture");

  const selectChip = useCallback((id: ChipId) => {
    if (id !== prevRef.current) {
      prevRef.current = id;
      setSceneKey((k) => k + 1);
    }
    setActive(id);
  }, []);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, "");
    if (hash !== "closer") return;
    const params = new URLSearchParams(window.location.search);
    const tool = params.get("tool") as ChipId | null;
    if (tool && CHIPS.some((c) => c.id === tool)) selectChip(tool);
  }, [selectChip]);

  const ActiveScene = SCENE[active];

  return (
    <section className="esi-landing__closer" id="closer" aria-label="Explore Esi tools">
      <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
        <div className="esi-landing__closer-frame">
          <nav aria-label="Esi tools">
            <ul className="esi-landing__closer-chips" role="tablist">
              {CHIPS.map((chip) => {
                const isActive = chip.id === active;
                return (
                  <li key={chip.id}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={chip.title}
                      aria-controls="closer-stage"
                      onClick={() => selectChip(chip.id)}
                      className={`esi-landing__closer-chip ${isActive ? "is-active" : ""}`}
                    >
                      <span className="esi-landing__closer-chip-icon" aria-hidden>
                        {isActive ? (
                          <svg viewBox="0 0 12 12" className="h-3 w-3">
                            <circle cx="6" cy="6" r="3" fill="currentColor" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 12 12" className="h-3 w-3">
                            <line x1="2" y1="6" x2="10" y2="6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                            <line x1="6" y1="2" x2="6" y2="10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                          </svg>
                        )}
                      </span>
                      <span>{chip.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="esi-landing__closer-stage" id="closer-stage" role="tabpanel">
            <div className="esi-landing__closer-window">
              <div className="esi-landing__closer-titlebar">
                <span className="esi-landing__closer-traffic" aria-hidden>
                  <span />
                  <span />
                  <span />
                </span>
                <span className="esi-landing__closer-title-label">
                  <span className="esi-landing__closer-title-mono">[esi]</span>
                  <span className="esi-landing__closer-title-sep" aria-hidden>
                    ·
                  </span>
                  <span className="esi-landing__closer-title-name">project-aurora</span>
                </span>
              </div>
              <div
                className="esi-landing__closer-canvas"
                data-scene={active}
                key={`${active}-${sceneKey}`}
              >
                <ActiveScene />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
