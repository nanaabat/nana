"use client";

import { useEffect } from "react";

/** Force dark theme on product pages so landing header type stays readable on ink field. */
export function ProductThemeForce() {
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.esiTheme = "dark";
    root.style.colorScheme = "dark";

    return () => {
      // Product → product: keep dark. Leaving chronicle: restore marketing cookie.
      if (/^\/product(\/|$)/.test(window.location.pathname)) return;
      const match = document.cookie.match(/(?:^|; )esi-theme=(light|dark)/);
      const fromCookie = match?.[1];
      if (fromCookie === "light" || fromCookie === "dark") {
        root.dataset.esiTheme = fromCookie;
        root.style.colorScheme = fromCookie;
      }
    };
  }, []);

  return null;
}
