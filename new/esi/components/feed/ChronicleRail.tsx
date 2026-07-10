"use client";

import { MORPHO_ACTIVITY_BY_ID } from "@/lib/copy/morpho";
import {
  CHRONICLE_PHASES,
  chroniclePhaseCaption,
  type ChroniclePhase,
} from "@/lib/portfolio/chronicle-phases";

type ChronicleRailProps = {
  activePhase: ChroniclePhase | "ALL";
  onPhaseChange: (phase: ChroniclePhase | "ALL") => void;
  momentCounts?: Partial<Record<ChroniclePhase, number>>;
};

export function ChronicleRail({ activePhase, onPhaseChange, momentCounts }: ChronicleRailProps) {
  const morphron = MORPHO_ACTIVITY_BY_ID.morphron;
  const caption =
    activePhase === "ALL"
      ? "Person + process · scrub their Morphron through every public moment"
      : chroniclePhaseCaption(activePhase);

  return (
    <section className="esi-public-profile__chronicle-rail" aria-label={morphron.name}>
      <p className="esi-public-profile__chronicle-eyebrow">{morphron.name}</p>
      <div className="esi-public-profile__chronicle-track" role="tablist" aria-label="Morphron phases">
        <button
          type="button"
          role="tab"
          aria-selected={activePhase === "ALL"}
          className={`esi-public-profile__chronicle-phase esi-public-profile__chronicle-phase--btn${activePhase === "ALL" ? " is-live" : ""}`}
          onClick={() => onPhaseChange("ALL")}
        >
          ALL
        </button>
        {CHRONICLE_PHASES.map((phase) => {
          const count = momentCounts?.[phase];
          return (
            <button
              key={phase}
              type="button"
              role="tab"
              aria-selected={activePhase === phase}
              className={`esi-public-profile__chronicle-phase esi-public-profile__chronicle-phase--btn${activePhase === phase ? " is-live" : ""}`}
              onClick={() => onPhaseChange(phase)}
            >
              {phase}
              {count != null && count > 0 ? (
                <span className="esi-public-profile__chronicle-count">{count}</span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p className="esi-public-profile__chronicle-caption">{caption}</p>
    </section>
  );
}
