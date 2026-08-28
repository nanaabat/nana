"use client";

import { useCallback, useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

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
  const {
    edge,
    dragging,
    isDraggable,
    dragThresholdPx,
    onDragHandleDown,
    onDragPointerDown,
    positionStyle,
  } = useDraggableDock(DOCK_POS_KEY, { disableAtMinWidth: 821 });

  const gestureRef = useRef<{ x: number; y: number; armed: boolean; dragged: boolean } | null>(
    null,
  );
  const suppressClickRef = useRef(false);

  const guardClick = useCallback((action: () => void) => {
    return () => {
      if (suppressClickRef.current) {
        suppressClickRef.current = false;
        return;
      }
      action();
    };
  }, []);

  const onDockPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (!isDraggable) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      gestureRef.current = { x: e.clientX, y: e.clientY, armed: true, dragged: false };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    },
    [isDraggable],
  );

  const onDockPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      const gesture = gestureRef.current;
      if (!gesture?.armed || dragging) return;
      const dx = e.clientX - gesture.x;
      const dy = e.clientY - gesture.y;
      if (Math.hypot(dx, dy) < dragThresholdPx) return;
      gesture.armed = false;
      gesture.dragged = true;
      suppressClickRef.current = true;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        /* ignore */
      }
      onDragHandleDown(gesture.x, gesture.y);
    },
    [dragThresholdPx, dragging, onDragHandleDown],
  );

  const onDockPointerUp = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      /* ignore */
    }
    if (gesture?.dragged) suppressClickRef.current = true;
  }, []);

  return (
    <nav
      className={`ii1-line-dock is-edge-${edge}${dragging ? " is-dragging" : ""}${
        !isDraggable ? " ii1-line-dock--desktop" : ""
      }`}
      aria-label="Line navigation"
      data-dock-edge={edge}
      style={positionStyle}
      onPointerDown={isDraggable ? onDockPointerDown : undefined}
      onPointerMove={isDraggable ? onDockPointerMove : undefined}
      onPointerUp={isDraggable ? onDockPointerUp : undefined}
      onPointerCancel={isDraggable ? onDockPointerUp : undefined}
    >
      {isDraggable ? (
        <button
          type="button"
          className="ii1-line-dock__drag-handle"
          aria-label="Drag dock"
          title="Drag to move"
          onPointerDown={onDragPointerDown}
        />
      ) : null}
      <DockIconBtn
        active={surface === "lines"}
        label={II1_LINE_HOME_LABEL}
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
        className="ii1-line-dock__drop"
        onClick={guardClick(onDrop)}
      >
        {II1_LINE_COMPOSE_LABEL}
      </button>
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
