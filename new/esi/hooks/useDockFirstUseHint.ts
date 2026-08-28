"use client";

import { useCallback, useEffect, useState } from "react";

/** One-time subtle hint for dock gestures (double-tap compose, expand search). */
export function useDockFirstUseHint(storageKey: string, enabled: boolean) {
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    try {
      if (!window.localStorage.getItem(storageKey)) setShowHint(true);
    } catch {
      /* ignore */
    }
  }, [enabled, storageKey]);

  const dismissHint = useCallback(() => {
    setShowHint(false);
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      /* ignore */
    }
  }, [storageKey]);

  return { showHint, dismissHint };
}
