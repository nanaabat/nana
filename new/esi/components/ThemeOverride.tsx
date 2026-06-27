"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { resolveEsiTheme, type EsiTheme } from "@/lib/theme/resolve-esi-theme";

function readForcedTheme(): string | null {
  return new URLSearchParams(window.location.search).get("esi-theme");
}

function applyTheme(theme: EsiTheme) {
  document.documentElement.dataset.esiTheme = theme;
  document.documentElement.style.colorScheme = theme;
}

/**
 * Syncs html[data-esi-theme] with OS light/dark (or ?esi-theme=).
 * Marketing routes stay light on production; localhost/dev can use dark landing.
 */
export function ThemeOverride() {
  const pathname = usePathname();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const embed = params.get("embed") === "1";

    const sync = () => {
      const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
      applyTheme(resolveEsiTheme(readForcedTheme(), pathname, prefersLight, window.location.hostname));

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
      if (!readForcedTheme()) sync();
    };
    mq.addEventListener("change", onChange);

    return () => mq.removeEventListener("change", onChange);
  }, [pathname]);

  return null;
}
