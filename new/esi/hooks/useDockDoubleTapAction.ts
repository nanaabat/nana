"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  DOCK_DOUBLE_TAP_MS,
  evaluateDoubleTap,
  type DoubleTapState,
} from "@/lib/ui/dock-gesture";

type Options = {
  /** When true, require double-tap (mobile draggable dock). */
  requireDoubleTap: boolean;
  shouldSuppressTap: () => boolean;
  onAction: () => void;
  onDismissHint?: () => void;
};

/** Mobile dock actions that should not fire on accidental single tap (compose, expand search). */
export function useDockDoubleTapAction({
  requireDoubleTap,
  shouldSuppressTap,
  onAction,
  onDismissHint,
}: Options) {
  const doubleTapRef = useRef<DoubleTapState>({ lastTapAt: null });
  const [armed, setArmed] = useState(false);
  const armedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearArmedTimer = useCallback(() => {
    if (armedTimerRef.current) {
      clearTimeout(armedTimerRef.current);
      armedTimerRef.current = null;
    }
  }, []);

  const tryAction = useCallback(() => {
    if (shouldSuppressTap()) return;

    if (!requireDoubleTap) {
      onAction();
      onDismissHint?.();
      return;
    }

    const now = Date.now();
    const { isDoubleTap, next } = evaluateDoubleTap(doubleTapRef.current, now);
    doubleTapRef.current = next;

    if (isDoubleTap) {
      clearArmedTimer();
      setArmed(false);
      onAction();
      onDismissHint?.();
      return;
    }

    setArmed(true);
    clearArmedTimer();
    armedTimerRef.current = setTimeout(() => setArmed(false), DOCK_DOUBLE_TAP_MS);
  }, [clearArmedTimer, onAction, onDismissHint, requireDoubleTap, shouldSuppressTap]);

  useEffect(() => () => clearArmedTimer(), [clearArmedTimer]);

  return { tryAction, armed };
}
