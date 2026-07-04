/** Set by beforeInteractive bootstrap on full `/` loads — skip chapter hash scroll once. */
export const LANDING_FRESH_SESSION_KEY = "esi-landing-fresh";

export function isLandingFreshLoad(): boolean {
  if (typeof window === "undefined") return false;
  return sessionStorage.getItem(LANDING_FRESH_SESSION_KEY) === "1";
}

export function clearLandingFreshLoad(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(LANDING_FRESH_SESSION_KEY);
}

/** Pin landing at the hero (hello + timeline dial). */
export function scrollLandingToHero(): void {
  if (typeof window === "undefined") return;
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  window.scrollTo(0, 0);
}
