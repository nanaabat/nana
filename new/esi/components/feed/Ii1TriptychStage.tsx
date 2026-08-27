"use client";

import { useMemo } from "react";
import { Ii1FrameMedia } from "@/components/feed/Ii1FrameMedia";
import { Ii1PhotoTagOverlay, type PhotoTag } from "@/components/feed/Ii1PhotoTagOverlay";
import type { Ii1Aspect, Ii1MediaStep } from "@/lib/morpho/post-formats";
import { focalForLook, type Ii1MediaFocal } from "@/lib/morpho/media-focal";
import { collagePlan, triptychPanesForLook, type Ii1Collage } from "@/lib/morpho/triptych-layout";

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
  keepEmpty?: boolean;
  collage?: Ii1Collage;
  mediaFit?: "cover" | "contain";
  stepIndex?: number;
  tags?: PhotoTag[];
  onTagsChange?: (next: PhotoTag[]) => void;
  excludeUserId?: string | null;
  taggable?: boolean;
  frameEditable?: boolean;
  onFocalChange?: (typeIndex: number, focal: Ii1MediaFocal) => void;
  /** Compose: look 3 crop starts fresh. Feed: older posts may reuse look 1. */
  inheritLookFocal?: boolean;
};

export function Ii1TriptychStage({
  cells,
  aspect = "portrait",
  lanes,
  activeLane,
  onSelectLane,
  keepEmpty = false,
  collage = "ribbon",
  mediaFit = "cover",
  stepIndex = 0,
  tags = [],
  onTagsChange,
  excludeUserId = null,
  taggable = false,
  frameEditable = false,
  onFocalChange,
  inheritLookFocal = true,
}: Props) {
  const panes = useMemo(() => triptychPanesForLook(cells, keepEmpty), [cells, keepEmpty]);
  const plan = collagePlan(aspect, keepEmpty ? Math.max(cells.length, 1) : panes.length, collage);

  if (panes.length === 0) return null;

  return (
    <div
      className={`ii1-triptych ii1-triptych--${plan.className} ii1-triptych--fit${
        keepEmpty ? " ii1-triptych--preview" : ""
      }`}
      role="group"
      aria-label="Process 3"
      data-count={panes.length}
      data-aspect={aspect}
      data-collage={plan.collage}
      data-ratio={plan.ratioLabel}
      data-layout={plan.layoutHint}
    >
      {panes.map((pane) => {
        const lane = lanes?.find((l) => l.typeIndex === pane.typeIndex);
        const isActive = activeLane === pane.typeIndex;
        const cellKey = `${pane.typeIndex}-${stepIndex}`;
        const framing = Boolean(frameEditable && pane.cell?.url && onFocalChange);
        const media = pane.cell?.url ? (
          <Ii1FrameMedia
            url={pane.cell.url}
            mediaKind={pane.cell.mediaKind}
            className={`ii1-triptych__media${mediaFit === "contain" ? " ii1-triptych__media--contain" : ""}`}
            alt={pane.cell.label ?? ""}
            focal={focalForLook(pane.cell, "matrix", { inheritSingle: inheritLookFocal })}
            editable={framing}
            onFocalChange={framing ? (next) => onFocalChange?.(pane.typeIndex, next) : undefined}
          />
        ) : (
          <span className="ii1-triptych__empty">
            {lane?.handle ? `@${lane.handle}` : `T${pane.typeIndex + 1}`}
          </span>
        );
        return (
          <div
            key={pane.cell?.id ?? `empty-${pane.typeIndex}`}
            className={`ii1-triptych__pane${isActive ? " is-active" : ""}${
              pane.cell?.url ? "" : " is-empty"
            }${framing ? " is-framing" : ""}`}
            role="button"
            tabIndex={0}
            onClick={() => onSelectLane?.(pane.typeIndex)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectLane?.(pane.typeIndex);
              }
            }}
            aria-label={
              framing
                ? `Lane ${pane.typeIndex + 1}, drag to frame`
                : lane?.handle
                  ? `Lane ${pane.typeIndex + 1}, @${lane.handle}`
                  : `Lane ${pane.typeIndex + 1}`
            }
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
