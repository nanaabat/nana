import { isAbaOsStandaloneDisplay } from "@/lib/abaos/runtime";

/** True when II.I runs from a home-screen PWA (not in-browser Safari/Chrome). */
export function isIi1StandaloneDisplay(): boolean {
  if (typeof window === "undefined") return false;
  return isAbaOsStandaloneDisplay({
    displayModeStandalone: Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches),
    iosNavigatorStandalone: Boolean(
      "standalone" in navigator && (navigator as Navigator & { standalone?: boolean }).standalone,
    ),
  });
}

/**
 * Always `default`. `black-translucent` plus any chrome or media in the
 * unsafe top is what expands iOS 26 Liquid Glass into a tall milky
 * status toolbar (taller than Instagram's thin overlay). Opaque
 * theme-color plus default keeps a short solid strip. Standalone still
 * uses viewport-fit cover so scrolled media can meet the physical edges.
 */
export function syncAppleStatusBarStyle(_standalone: boolean): void {
  if (typeof document === "undefined") return;
  let meta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "apple-mobile-web-app-status-bar-style");
    document.head.appendChild(meta);
  }
  meta.setAttribute("content", "default");
}
