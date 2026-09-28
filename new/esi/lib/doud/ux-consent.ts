export const DOUD_UX_CONSENT_FILE = "ux-consent.json";

export const DOUD_UX_CONSENT_SOURCES = [
  "install_rhino",
  "install_illustrator",
  "install_mac",
  "settings",
  "reinstall",
  "doud_campus_terms",
] as const;

export type DoudUxConsentSource = (typeof DOUD_UX_CONSENT_SOURCES)[number];

export function parseDoudUxConsentSource(raw: unknown): DoudUxConsentSource {
  const value = String(raw ?? "").trim();
  return (DOUD_UX_CONSENT_SOURCES as readonly string[]).includes(value)
    ? (value as DoudUxConsentSource)
    : "install_rhino";
}

export function readUxConsent(jsonText: string): boolean {
  if (!jsonText || !jsonText.trim()) return false;
  try {
    const rec = JSON.parse(jsonText) as { opted_in?: unknown };
    return rec.opted_in === true;
  } catch {
    return false;
  }
}

export function uxConsentStampJson(optedIn: boolean, source: DoudUxConsentSource): string {
  return JSON.stringify({
    opted_in: optedIn === true,
    source,
    decided_at: "install",
  });
}

/** Events that leave the machine only after a Yes at install. */
export const CONSENT_GATED_EVENTS = new Set([
  "doud.wake",
  "doud.action",
  "doud.lesson",
  "doud.status",
  "doud.intro",
  "doud.mark_wrong",
  "esi.page",
]);

export function isConsentGatedEvent(event: string): boolean {
  return CONSENT_GATED_EVENTS.has(event);
}
