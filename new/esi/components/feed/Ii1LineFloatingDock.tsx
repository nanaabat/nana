"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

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

const DOCK_POS_KEY = "ii1-line-dock-pos";

type DockPos = { x: number; y: number };

type Props = {
  surface: Ii1LineSurfaceId;
  onSurface: (next: Ii1LineSurfaceId) => void;
  onDrop: () => void;
};

function readStoredPos(): DockPos {
  if (typeof window === "undefined") return { x: 0, y: 0 };
  try {
    const raw = window.localStorage.getItem(DOCK_POS_KEY);
    if (!raw) return { x: 0, y: 0 };
    const parsed = JSON.parse(raw) as DockPos;
    if (typeof parsed.x === "number" && typeof parsed.y === "number") {
      return {
        x: Math.max(-160, Math.min(160, parsed.x)),
        y: Math.max(-220, Math.min(220, parsed.y)),
      };
    }
  } catch {
    /* ignore */
  }
  return { x: 0, y: 0 };
}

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
  const [offset, setOffset] = useState<DockPos>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(
    null,
  );

  useEffect(() => {
    setOffset(readStoredPos());
  }, []);

  const persistPos = useCallback((pos: DockPos) => {
    try {
      window.localStorage.setItem(DOCK_POS_KEY, JSON.stringify(pos));
    } catch {
      /* ignore */
    }
  }, []);

  const onDragHandleDown = (clientX: number, clientY: number) => {
    dragRef.current = {
      startX: clientX,
      startY: clientY,
      baseX: offset.x,
      baseY: offset.y,
    };
    setDragging(true);
  };

  useEffect(() => {
    if (!dragging) return;

    const onMove = (clientX: number, clientY: number) => {
      const drag = dragRef.current;
      if (!drag) return;
      const next: DockPos = {
        x: Math.max(-160, Math.min(160, drag.baseX + (clientX - drag.startX))),
        y: Math.max(-220, Math.min(220, drag.baseY - (clientY - drag.startY))),
      };
      setOffset(next);
    };

    const onPointerMove = (e: PointerEvent) => onMove(e.clientX, e.clientY);
    const onPointerUp = () => {
      setDragging(false);
      dragRef.current = null;
      setOffset((current) => {
        persistPos(current);
        return current;
      });
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [dragging, persistPos]);

  return (
    <nav
      className={`ii1-line-dock${dragging ? " is-dragging" : ""}`}
      aria-label="Line navigation"
      style={{
        left: `calc(50% + ${offset.x}px)`,
        bottom: `calc(4.25rem + env(safe-area-inset-bottom, 0px) + ${offset.y}px)`,
      }}
    >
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
