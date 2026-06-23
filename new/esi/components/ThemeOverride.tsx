"use client";

import { useEffect } from "react";

/**
 * Applies ?esi-theme=light|dark on <html> so any page can be forced
 * independent of OS prefers-color-scheme. Used by /theme-preview iframes
 * and for manual QA links.
 */
export function ThemeOverride() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const theme = params.get("esi-theme");
    const embed = params.get("embed") === "1";

    if (theme === "light" || theme === "dark") {
      document.documentElement.dataset.esiTheme = theme;
    } else {
      delete document.documentElement.dataset.esiTheme;
    }

    if (embed) {
      document.body.classList.add("esi-embed");
      document.documentElement.classList.add("esi-embed-root");
    } else {
      document.body.classList.remove("esi-embed");
      document.documentElement.classList.remove("esi-embed-root");
    }
  }, []);

  return null;
}
