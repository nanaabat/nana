"use client";

import type { ReactNode } from "react";

import {
  II1_LINE_CHAINS_LABEL,
  II1_LINE_COMPOSE_LABEL,
  II1_LINE_HOME_LABEL,
  II1_LINE_YOURS_LABEL,
} from "@/lib/ii1/shipped-lines";
import type { Ii1LineSurfaceId } from "@/lib/ii1/shipped-lines";
import {
  Ii1LineChainsIcon,
  Ii1LineLadderIcon,
  Ii1LineYoursIcon,
} from "@/components/feed/Ii1LineDockIcons";
import { useDraggableDock } from "@/hooks/useDraggableDock";

const DOCK_POS_KEY = "ii1-line-dock-pos";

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

/** Floating dock: Home (ladder), Yours, Drop center, Chains. Draggable on phone. */
export function Ii1LineFloatingDock({ surface, onSurface, onDrop }: Props) {
  const { dragging, isDraggable, onDragHandleDown, positionStyle } = useDraggableDock(
    DOCK_POS_KEY,
    { disableAtMinWidth: 821 },
  );

  return (
    <nav
      className={`ii1-line-dock${dragging ? " is-dragging" : ""}${
        !isDraggable ? " ii1-line-dock--desktop" : ""
      }`}
      aria-label="Line navigation"
      style={positionStyle}
    >
      {isDraggable ? (
        <button
          type="button"
          className="ii1-line-dock__drag-handle"
          aria-label="Drag dock"
          title="Drag to move"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            onDragHandleDown(e.clientX, e.clientY);
          }}
        />
      ) : null}
      <DockIconBtn
        active={surface === "lines"}
        label={II1_LINE_HOME_LABEL}
        onClick={() => onSurface("lines")}
      >
        <Ii1LineLadderIcon />
      </DockIconBtn>
      <DockIconBtn
        active={surface === "yours"}
        label={II1_LINE_YOURS_LABEL}
        onClick={() => onSurface("yours")}
      >
        <Ii1LineYoursIcon />
      </DockIconBtn>
      <button type="button" className="ii1-line-dock__drop" onClick={onDrop}>
        {II1_LINE_COMPOSE_LABEL}
      </button>
      <DockIconBtn
        active={surface === "inbox"}
        label={II1_LINE_CHAINS_LABEL}
        onClick={() => onSurface("inbox")}
      >
        <Ii1LineChainsIcon />
      </DockIconBtn>
    </nav>
  );
}
