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
 * Safari browse uses `default` so iOS does not frost the status strip.
 * Standalone PWA may keep black-translucent for the home indicator. Home
 * media still paints to the physical top; Search / Mine stay below the strip.
 */
export function syncAppleStatusBarStyle(standalone: boolean): void {
  if (typeof document === "undefined") return;
  let meta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "apple-mobile-web-app-status-bar-style");
    document.head.appendChild(meta);
  }
  meta.setAttribute("content", standalone ? "black-translucent" : "default");
}
