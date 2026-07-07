"use client";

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
  const caption =
    activePhase === "ALL"
      ? "Public timeline · portfolio moments and vaults shared on Esi"
      : chroniclePhaseCaption(activePhase);

  return (
    <section className="esi-public-profile__chronicle-rail" aria-label="Chronicle time machine">
      <p className="esi-public-profile__chronicle-eyebrow">Chronicle</p>
      <div className="esi-public-profile__chronicle-track" role="tablist" aria-label="Chronicle phases">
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
