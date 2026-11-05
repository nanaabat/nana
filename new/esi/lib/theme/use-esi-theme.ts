"use client";

import { useSyncExternalStore } from "react";
import type { EsiTheme } from "@/lib/theme/resolve-esi-theme";

function subscribe(onStoreChange: () => void) {
  const obs = new MutationObserver(onStoreChange);
  obs.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-esi-theme"],
  });
  return () => obs.disconnect();
}

function getSnapshot(): EsiTheme {
  return document.documentElement.dataset.esiTheme === "dark" ? "dark" : "light";
}

/**
 * Reads html[data-esi-theme]. `serverTheme` is the SSR snapshot so the first
 * HTML matches the request. After hydration the live attribute wins, which
 * is how light stays still when the OS or ?esi-theme= flips the page.
 */
export function useEsiTheme(serverTheme: EsiTheme = "light"): EsiTheme {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverTheme);
}
