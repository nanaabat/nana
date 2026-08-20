"use client";

import { useMemo, useRef } from "react";
import { Ii1PhotoTagOverlay, type PhotoTag } from "@/components/feed/Ii1PhotoTagOverlay";
import type { Ii1Aspect, Ii1MediaStep } from "@/lib/morpho/post-formats";
import {
  II1_FOCAL_DEFAULT,
  ii1FocalStyle,
  panIi1Focal,
  zoomIi1Focal,
  type Ii1MediaFocal,
} from "@/lib/morpho/media-focal";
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
  /** Show empty lanes so 3-up composition is visible while composing. */
  keepEmpty?: boolean;
  collage?: Ii1Collage;
  /** contain = whole photo visible in the pane. */
  mediaFit?: "cover" | "contain";
  stepIndex?: number;
  tags?: PhotoTag[];
  onTagsChange?: (next: PhotoTag[]) => void;
  excludeUserId?: string | null;
  taggable?: boolean;
  /** Owner can pan and zoom each slot. Viewers never get this. */
  frameEditable?: boolean;
  onFocalChange?: (typeIndex: number, focal: Ii1MediaFocal) => void;
};

function TriptychMedia({
  cell,
  fit,
}: {
  cell: Ii1MediaStep;
  fit: "cover" | "contain";
}) {
  const className = `ii1-triptych__media${fit === "contain" ? " ii1-triptych__media--contain" : ""}`;
  const style = ii1FocalStyle(cell.focal);
  if (cell.mediaKind === "video") {
    return (
      <video
        className={className}
        src={cell.url}
        muted
        playsInline
        preload="metadata"
        style={style}
      />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={className} src={cell.url} alt={cell.label ?? ""} style={style} />;
}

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
}: Props) {
  const panes = useMemo(() => triptychPanesForLook(cells, keepEmpty), [cells, keepEmpty]);
  const plan = collagePlan(aspect, keepEmpty ? Math.max(cells.length, 1) : panes.length, collage);
  const drag = useRef<{
    typeIndex: number;
    pointerId: number;
    x: number;
    y: number;
    focal: Ii1MediaFocal;
    moved: boolean;
  } | null>(null);

  if (panes.length === 0) return null;

  return (
    <div
      className={`ii1-triptych ii1-triptych--${plan.className} ii1-triptych--fit${keepEmpty ? " ii1-triptych--preview" : ""}`}
      role="group"
      aria-label="Process collage"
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
          <TriptychMedia cell={pane.cell} fit={mediaFit} />
        ) : (
          <span className="ii1-triptych__empty">T{pane.typeIndex + 1}</span>
        );
        return (
          <div
            key={pane.cell?.id ?? `empty-${pane.typeIndex}`}
            className={`ii1-triptych__pane${isActive ? " is-active" : ""}${
              pane.cell?.url ? "" : " is-empty"
            }${framing ? " is-framing" : ""}`}
            role="button"
            tabIndex={0}
            onPointerDown={(e) => {
              if (e.pointerType === "mouse" && e.button !== 0) return;
              onSelectLane?.(pane.typeIndex);
              if (!framing || !pane.cell) return;
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              drag.current = {
                typeIndex: pane.typeIndex,
                pointerId: e.pointerId,
                x: e.clientX,
                y: e.clientY,
                focal: pane.cell.focal ?? { ...II1_FOCAL_DEFAULT },
                moved: false,
              };
            }}
            onPointerMove={(e) => {
              const state = drag.current;
              if (!state || state.pointerId !== e.pointerId || !framing) return;
              const dx = e.clientX - state.x;
              const dy = e.clientY - state.y;
              if (!state.moved && Math.hypot(dx, dy) < 6) return;
              state.moved = true;
              e.stopPropagation();
              const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
              onFocalChange?.(
                pane.typeIndex,
                panIi1Focal(state.focal, dx, dy, { w: box.width, h: box.height }),
              );
            }}
            onPointerUp={(e) => {
              if (drag.current?.pointerId === e.pointerId) drag.current = null;
            }}
            onPointerCancel={() => {
              drag.current = null;
            }}
            onWheel={(e) => {
              if (!framing || !pane.cell) return;
              e.preventDefault();
              e.stopPropagation();
              const current = pane.cell.focal ?? { ...II1_FOCAL_DEFAULT };
              const next = current.zoom + (e.deltaY < 0 ? 0.08 : -0.08);
              onFocalChange?.(pane.typeIndex, zoomIi1Focal(current, next));
            }}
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
            {framing && isActive ? (
              <span className="ii1-triptych__frame-cue">Drag to frame</span>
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
