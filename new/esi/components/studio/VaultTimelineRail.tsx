"use client";

import Link from "next/link";
import { getStateTitle } from "@/lib/utils/state-display";
import type { StateWithFile } from "@/types/state";

type VaultTimelineRailProps = {
  projectId: string;
  states: StateWithFile[];
  maxDots?: number;
};

export function VaultTimelineRail({ projectId, states, maxDots = 12 }: VaultTimelineRailProps) {
  if (states.length === 0) return null;

  const visible =
    states.length > maxDots ? states.slice(states.length - maxDots) : states;
  const hiddenCount = states.length - visible.length;
  const currentId = states.find((s) => s.current)?.id ?? visible[visible.length - 1]?.id;

  return (
    <div className="esi-vault-rail" aria-label="Version timeline">
      <div className="esi-vault-rail__track">
        <span className="esi-vault-rail__line" aria-hidden />
        {hiddenCount > 0 ? (
          <span className="esi-vault-rail__ellipsis" title={`${hiddenCount} earlier states`}>
            +{hiddenCount}
          </span>
        ) : null}
        {visible.map((state, index) => {
          const isCurrent = state.id === currentId;
          const isLast = index === visible.length - 1;
          return (
            <Link
              key={state.id}
              href={`/projects/${projectId}#state-${state.id}`}
              className={`esi-vault-rail__dot${isCurrent ? " is-current" : ""}${isLast ? " is-latest" : ""}`}
              title={getStateTitle(state)}
            >
              <span className="esi-vault-rail__dot-core" aria-hidden />
              <span className="sr-only">{getStateTitle(state)}</span>
            </Link>
          );
        })}
      </div>
      <div className="esi-vault-rail__labels">
        <span>v01</span>
        <span>v{String(states.length).padStart(2, "0")}</span>
      </div>
    </div>
  );
}
