"use client";

import { type ReactNode } from "react";

import {
  II1_LINE_CHAINS_LABEL,
  II1_LINE_COMPOSE_LABEL,
  II1_LINE_LADDER_LABEL,
  II1_LINE_WORLDS_LABEL,
  II1_LINE_YOURS_LABEL,
} from "@/lib/ii1/shipped-lines";
import type { Ii1LineSurfaceId } from "@/lib/ii1/shipped-lines";
import {
  Ii1LineChainsIcon,
  Ii1LineLadderIcon,
  Ii1LineWorldsIcon,
  Ii1LineYoursIcon,
} from "@/components/feed/Ii1LineDockIcons";
import { useDockChromeGesture } from "@/hooks/useDockChromeGesture";
import { useDockDoubleTapAction } from "@/hooks/useDockDoubleTapAction";
import { useDockFirstUseHint } from "@/hooks/useDockFirstUseHint";
import { useDraggableDock } from "@/hooks/useDraggableDock";

const DOCK_POS_KEY = "ii1-line-dock-pos";
const COMPOSE_HINT_KEY = "ii1-line-dock-compose-hint";

type Props = {
  surface: Ii1LineSurfaceId;
  onSurface: (next: Ii1LineSurfaceId) => void;
  onDrop: () => void;
};

function DockIconBtn({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`ii1-line-dock__icon-btn${active ? " is-on" : ""}`}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <span className="ii1-line-dock__icon" aria-hidden>
        {children}
      </span>
      <span className="ii1-line-dock__label">{label}</span>
    </button>
  );
}

/** Floating dock: Ladder, Yours, Drop, Worlds, Chains. */
export function Ii1LineFloatingDock({ surface, onSurface, onDrop }: Props) {
  const {
    edge,
    dragging,
    isDraggable,
    isVertical,
    repositionPointerHandlers,
    positionStyle,
  } = useDraggableDock(DOCK_POS_KEY, { disableAtMinWidth: 821 });

  const { guardClick, shouldSuppressTap } = useDockChromeGesture({ dragging });

  const { showHint, dismissHint } = useDockFirstUseHint(COMPOSE_HINT_KEY, isDraggable);

  const { tryAction: tryCompose, armed: composeArmed } = useDockDoubleTapAction({
    requireDoubleTap: isDraggable,
    shouldSuppressTap,
    onAction: onDrop,
    onDismissHint: dismissHint,
  });

  const composeLabel = isDraggable
    ? `${II1_LINE_COMPOSE_LABEL}, double tap to compose`
    : II1_LINE_COMPOSE_LABEL;
  const composeTitle = isDraggable ? "Double tap to compose" : II1_LINE_COMPOSE_LABEL;
  const moveTitle = "Two-finger pinch to move";

  return (
    <nav
      className={`ii1-line-dock is-edge-${edge}${isVertical ? " is-vertical" : " is-horizontal"}${
        dragging ? " is-dragging" : ""
      }${!isDraggable ? " ii1-line-dock--desktop" : ""}`}
      aria-label="Line navigation"
      data-dock-edge={edge}
      style={positionStyle}
      {...repositionPointerHandlers}
    >
      {isDraggable ? (
        <span className="ii1-line-dock__drag-handle" aria-hidden title={moveTitle} />
      ) : null}
      <DockIconBtn
        active={surface === "lines"}
        label={II1_LINE_LADDER_LABEL}
        onClick={guardClick(() => onSurface("lines"))}
      >
        <Ii1LineLadderIcon />
      </DockIconBtn>
      <DockIconBtn
        active={surface === "yours"}
        label={II1_LINE_YOURS_LABEL}
        onClick={guardClick(() => onSurface("yours"))}
      >
        <Ii1LineYoursIcon />
      </DockIconBtn>
      <button
        type="button"
        className={`ii1-line-dock__drop${composeArmed ? " is-compose-armed" : ""}`}
        aria-label={composeLabel}
        title={composeTitle}
        onClick={tryCompose}
      >
        {II1_LINE_COMPOSE_LABEL}
        {showHint ? (
          <span className="ii1-line-dock__action-hint" aria-hidden>
            Double tap
          </span>
        ) : null}
      </button>
      <DockIconBtn
        active={surface === "worlds"}
        label={II1_LINE_WORLDS_LABEL}
        onClick={guardClick(() => onSurface("worlds"))}
      >
        <Ii1LineWorldsIcon />
      </DockIconBtn>
      <DockIconBtn
        active={surface === "inbox"}
        label={II1_LINE_CHAINS_LABEL}
        onClick={guardClick(() => onSurface("inbox"))}
      >
        <Ii1LineChainsIcon />
      </DockIconBtn>
    </nav>
  );
}
