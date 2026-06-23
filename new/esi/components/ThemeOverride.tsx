"use client";

import { useEffect } from "react";

type EsiTheme = "light" | "dark";

function readForcedTheme(): EsiTheme | null {
  const forced = new URLSearchParams(window.location.search).get("esi-theme");
  if (forced === "light" || forced === "dark") return forced;
  return null;
}

function readSystemTheme(): EsiTheme {
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function applyTheme(theme: EsiTheme) {
  document.documentElement.dataset.esiTheme = theme;
  document.documentElement.style.colorScheme = theme;
}

/**
 * Keeps html[data-esi-theme] in sync with OS light/dark (or ?esi-theme= override).
 * All theme CSS keys off this attribute — not raw @media alone.
 */
export function ThemeOverride() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const embed = params.get("embed") === "1";

    const sync = () => {
      applyTheme(readForcedTheme() ?? readSystemTheme());

      if (embed) {
        document.body.classList.add("esi-embed");
        document.documentElement.classList.add("esi-embed-root");
      } else {
        document.body.classList.remove("esi-embed");
        document.documentElement.classList.remove("esi-embed-root");
      }
    };

    sync();

    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => {
      if (!readForcedTheme()) applyTheme(readSystemTheme());
    };
    mq.addEventListener("change", onChange);

    return () => mq.removeEventListener("change", onChange);
  }, []);

  return null;
}
