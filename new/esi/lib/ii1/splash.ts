/** II.I phone launch splash (Instagram-fast). */

/** Matches Ladder / feed field (workspace light default). Theme live via CSS tokens. */
export const II1_SPLASH_BG = "#f5f5f7";

/** Exact logo palette sampled from the splash art. */
export const II1_SPLASH_COLORS = {
  bg: II1_SPLASH_BG,
  teal: "#24a189",
  yellow: "#f9af07",
  navy: "#252c6e",
  coral: "#f2572e",
  purple: "#6b5aaf",
} as const;

export const II1_SPLASH_SESSION_KEY = "ii1-launch-splash-v2";

/** Full design (words) appears after logo spring. */
export const II1_SPLASH_FULL_AT_MS = 140;

/** Logo-only phone home beat (Image 2). */
export const II1_SPLASH_DISPLAY_AT_MS = 520;

/** Overlay starts fading into Ladder home. */
export const II1_SPLASH_EXIT_AT_MS = 720;

/** Splash minimum time before reveal. ~IG open speed. */
export const II1_SPLASH_TOTAL_MS = 980;

export function shouldPlayIi1LaunchSplash(opts: {
  force?: boolean;
  phonePreview?: boolean;
  standalone?: boolean;
  narrowPhone?: boolean;
}): boolean {
  if (opts.force || opts.phonePreview) return true;
  if (typeof window === "undefined") return false;
  if (!(opts.standalone || opts.narrowPhone)) return false;
  try {
    return sessionStorage.getItem(II1_SPLASH_SESSION_KEY) !== "1";
  } catch {
    return true;
  }
}

export function markIi1LaunchSplashSeen(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(II1_SPLASH_SESSION_KEY, "1");
  } catch {
    // ignore quota / private mode
  }
}
