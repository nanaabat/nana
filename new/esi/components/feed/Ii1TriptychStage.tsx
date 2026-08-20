"use client";

import { useMemo } from "react";
import { Ii1PhotoTagOverlay, type PhotoTag } from "@/components/feed/Ii1PhotoTagOverlay";
import type { Ii1Aspect, Ii1MediaStep } from "@/lib/morpho/post-formats";
import { pickTriptychClass, triptychPanesForLook } from "@/lib/morpho/triptych-layout";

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
  /** Show empty lanes so 3-up composition is visible while composing. */
  keepEmpty?: boolean;
  /** contain = whole photo visible in the pane (create preview). */
  mediaFit?: "cover" | "contain";
  stepIndex?: number;
  tags?: PhotoTag[];
  onTagsChange?: (next: PhotoTag[]) => void;
  excludeUserId?: string | null;
  taggable?: boolean;
};

function TriptychMedia({
  cell,
  fit,
}: {
  cell: Ii1MediaStep;
  fit: "cover" | "contain";
}) {
  const className = `ii1-triptych__media${fit === "contain" ? " ii1-triptych__media--contain" : ""}`;
  if (cell.mediaKind === "video") {
    return <video className={className} src={cell.url} muted playsInline preload="metadata" />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={cell.url} alt={cell.label ?? ""} />;
}

export function Ii1TriptychStage({
  cells,
  aspect = "portrait",
  lanes,
  activeLane,
  onSelectLane,
  keepEmpty = false,
  mediaFit = "cover",
  stepIndex = 0,
  tags = [],
  onTagsChange,
  excludeUserId = null,
  taggable = false,
}: Props) {
  const panes = useMemo(() => triptychPanesForLook(cells, keepEmpty), [cells, keepEmpty]);
  const layout = pickTriptychClass(keepEmpty ? Math.max(cells.length, 1) : panes.length, aspect);

  if (panes.length === 0) return null;

  return (
    <div
      className={`ii1-triptych ii1-triptych--${layout}${keepEmpty ? " ii1-triptych--preview" : ""}`}
      role="group"
      aria-label="Process triptych"
      data-count={panes.length}
      data-aspect={aspect}
    >
      {panes.map((pane) => {
        const lane = lanes?.find((l) => l.typeIndex === pane.typeIndex);
        const isActive = activeLane === pane.typeIndex;
        const cellKey = `${pane.typeIndex}-${stepIndex}`;
        const media = pane.cell?.url ? (
          <TriptychMedia cell={pane.cell} fit={mediaFit} />
        ) : (
          <span className="ii1-triptych__empty">T{pane.typeIndex + 1}</span>
        );
        return (
          <div
            key={pane.cell?.id ?? `empty-${pane.typeIndex}`}
            className={`ii1-triptych__pane${isActive ? " is-active" : ""}${pane.cell?.url ? "" : " is-empty"}`}
            role="button"
            tabIndex={0}
            onClick={() => onSelectLane?.(pane.typeIndex)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectLane?.(pane.typeIndex);
              }
            }}
            aria-label={lane?.handle ? `Lane ${pane.typeIndex + 1}, @${lane.handle}` : `Lane ${pane.typeIndex + 1}`}
          >
            {lane?.handle ? (
              <span className="ii1-triptych__lane-label">@{lane.handle}</span>
            ) : null}
            {taggable && pane.cell?.url ? (
              <Ii1PhotoTagOverlay
                tags={tags}
                cellKey={cellKey}
                onChange={onTagsChange}
                excludeUserId={excludeUserId}
              >
                {media}
              </Ii1PhotoTagOverlay>
            ) : (
              media
            )}
          </div>
        );
      })}
    </div>
  );
}
