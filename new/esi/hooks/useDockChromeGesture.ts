"use client";

import { useCallback, useEffect, useRef } from "react";

import { postDragSuppressUntilMs, shouldSuppressDockTap } from "@/lib/ui/dock-gesture";

type Options = {
  dragging: boolean;
};

/** Tap suppression after a two-finger (or mouse) dock move. Clicks stay live during 1-finger use. */
export function useDockChromeGesture({ dragging }: Options) {
  const suppressClickRef = useRef(false);
  const postDragSuppressUntilRef = useRef<number | null>(null);
  const prevDraggingRef = useRef(false);

  useEffect(() => {
    if (prevDraggingRef.current && !dragging) {
      postDragSuppressUntilRef.current = postDragSuppressUntilMs(Date.now());
      suppressClickRef.current = true;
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

  return {
    guardClick,
    shouldSuppressTap,
    suppressClickRef,
  };
}
