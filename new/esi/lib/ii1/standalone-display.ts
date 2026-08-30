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
