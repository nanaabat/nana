"use client";

import { useEffect } from "react";

/** Force dark theme on public product / enterprise pages. */
export function ProductThemeForce() {
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.dataset.esiTheme;
    root.dataset.esiTheme = "dark";
    return () => {
      if (prev === undefined) delete root.dataset.esiTheme;
      else root.dataset.esiTheme = prev;
    };
  }, []);

  return null;
}
