"use client";

import { useEffect } from "react";

/**
 * Keep product pages on the active site theme.
 * Previously forced dark; light mode now has its own product tokens.
 */
export function ProductThemeForce() {
  useEffect(() => {
    /* no-op: product shell follows html[data-esi-theme] */
  }, []);

  return null;
}
