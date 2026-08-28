"use client";

import { useCallback, useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";

import {
  movementExceedsDragThreshold,
  postDragSuppressUntilMs,
  shouldSuppressDockTap,
} from "@/lib/ui/dock-gesture";

type Options = {
  isDraggable: boolean;
  dragging: boolean;
  dragThresholdPx: number;
  onDragHandleDown: (clientX: number, clientY: number) => void;
};

/** Whole-pill pointer gesture: drag reposition with movement threshold and tap suppression. */
export function useDockChromeGesture({
  isDraggable,
  dragging,
  dragThresholdPx,
  onDragHandleDown,
}: Options) {
  const gestureRef = useRef<{ x: number; y: number; armed: boolean; dragged: boolean } | null>(
    null,
  );
  const suppressClickRef = useRef(false);
  const postDragSuppressUntilRef = useRef<number | null>(null);
  const prevDraggingRef = useRef(false);

  useEffect(() => {
    if (prevDraggingRef.current && !dragging) {
      postDragSuppressUntilRef.current = postDragSuppressUntilMs(Date.now());
    }
    prevDraggingRef.current = dragging;
  }, [dragging]);

  const shouldSuppressTap = useCallback(
    (wasGestureDrag = suppressClickRef.current) => {
      return shouldSuppressDockTap({
        wasGestureDrag,
        dockDragging: dragging,
        postDragSuppressUntil: postDragSuppressUntilRef.current,
        nowMs: Date.now(),
      });
    },
    [dragging],
  );

  const guardClick = useCallback(
    (action: () => void) => {
      return () => {
        if (shouldSuppressTap()) {
          suppressClickRef.current = false;
          return;
        }
        action();
      };
    },
    [shouldSuppressTap],
  );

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
      if (!movementExceedsDragThreshold(dx, dy, dragThresholdPx)) return;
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

  const navPointerHandlers = isDraggable
    ? {
        onPointerDown: onDockPointerDown,
        onPointerMove: onDockPointerMove,
        onPointerUp: onDockPointerUp,
        onPointerCancel: onDockPointerUp,
      }
    : {};

  return {
    navPointerHandlers,
    guardClick,
    shouldSuppressTap,
    suppressClickRef,
  };
}
