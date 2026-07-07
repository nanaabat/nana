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

function getServerSnapshot(): EsiTheme {
  return "light";
}

/** Client-only — reads html[data-esi-theme] set by layout bootstrap. */
export function useEsiTheme(): EsiTheme {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
