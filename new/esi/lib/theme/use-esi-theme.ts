"use client";

import { useSyncExternalStore } from "react";
import type { SiteTheme } from "@/lib/theme/doud-theme-client";

export type EsiTheme = SiteTheme;

function subscribe(onStoreChange: () => void) {
  const obs = new MutationObserver(onStoreChange);
  obs.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-doud-theme", "data-esi-theme"],
  });
  return () => obs.disconnect();
}

function getSnapshot(): EsiTheme {
  const root = document.documentElement;
  if (root.dataset.doudTheme === "dark" || root.dataset.esiTheme === "dark") return "dark";
  if (root.dataset.doudTheme === "light" || root.dataset.esiTheme === "light") return "light";
  return "light";
}

/**
 * Reads html[data-doud-theme] on Doud and html[data-esi-theme] on Esi.
 * `serverTheme` is the SSR snapshot so the first HTML matches the request.
 */
export function useEsiTheme(serverTheme: EsiTheme = "light"): EsiTheme {
  return useSyncExternalStore(subscribe, getSnapshot, () => serverTheme);
}
