"use client";

import { useMemo } from "react";
import type { Ii1Aspect, Ii1MediaStep } from "@/lib/morpho/post-formats";
import { filledTriptychPanes, pickTriptychClass } from "@/lib/morpho/triptych-layout";

type LaneFace = {
  typeIndex: number;
  userId: string;
  handle?: string;
  displayName?: string;
  avatarUrl?: string;
};

type Props = {
  cells: Array<Ii1MediaStep | null>;
  aspect?: Ii1Aspect;
  lanes?: LaneFace[];
  activeLane?: number | null;
  onSelectLane?: (typeIndex: number) => void;
};

function TriptychMedia({ cell }: { cell: Ii1MediaStep }) {
  if (cell.mediaKind === "video") {
    return (
      <video
        className="ii1-triptych__media"
        src={cell.url}
        muted
        playsInline
        preload="metadata"
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="ii1-triptych__media" src={cell.url} alt={cell.label ?? ""} />
  );
}

export function Ii1TriptychStage({
  cells,
  aspect = "portrait",
  lanes,
  activeLane,
  onSelectLane,
}: Props) {
  const panes = useMemo(() => filledTriptychPanes(cells), [cells]);
  const layout = pickTriptychClass(panes.length, aspect);

  if (panes.length === 0) return null;

  return (
    <div
      className={`ii1-triptych ii1-triptych--${layout}`}
      role="group"
      aria-label="Process triptych"
      data-count={panes.length}
      data-aspect={aspect}
    >
      {panes.map((pane) => {
        const lane = lanes?.find((l) => l.typeIndex === pane.typeIndex);
        const isActive = activeLane === pane.typeIndex;
        return (
          <button
            key={pane.cell.id}
            type="button"
            className={`ii1-triptych__pane${isActive ? " is-active" : ""}`}
            onClick={() => onSelectLane?.(pane.typeIndex)}
            aria-label={lane?.handle ? `Lane ${pane.typeIndex + 1}, @${lane.handle}` : `Lane ${pane.typeIndex + 1}`}
          >
            {lane?.handle ? (
              <span className="ii1-triptych__lane-label">@{lane.handle}</span>
            ) : null}
            <TriptychMedia cell={pane.cell} />
          </button>
        );
      })}
    </div>
  );
}
