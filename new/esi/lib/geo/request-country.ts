/** ISO 3166-1 alpha-2 → coarse continent codes used by feature rings. */
const COUNTRY_TO_CONTINENT: Record<string, string> = {
  US: "NA",
  CA: "NA",
  MX: "NA",
  GT: "NA",
  CR: "NA",
  PA: "NA",
  BR: "SA",
  AR: "SA",
  CL: "SA",
  CO: "SA",
  PE: "SA",
  GB: "EU",
  IE: "EU",
  FR: "EU",
  DE: "EU",
  ES: "EU",
  IT: "EU",
  NL: "EU",
  BE: "EU",
  PT: "EU",
  PL: "EU",
  SE: "EU",
  NO: "EU",
  DK: "EU",
  FI: "EU",
  CH: "EU",
  AT: "EU",
  GH: "AF",
  NG: "AF",
  KE: "AF",
  ZA: "AF",
  EG: "AF",
  MA: "AF",
  ET: "AF",
  TZ: "AF",
  IN: "AS",
  CN: "AS",
  JP: "AS",
  KR: "AS",
  SG: "AS",
  HK: "AS",
  TW: "AS",
  AE: "AS",
  SA: "AS",
  IL: "AS",
  AU: "OC",
  NZ: "OC",
};

export const FEATURE_CONTINENTS = ["NA", "SA", "EU", "AF", "AS", "OC"] as const;
export type FeatureContinent = (typeof FEATURE_CONTINENTS)[number];

export function countryToContinent(country: string | null | undefined): string | null {
  if (!country) return null;
  const c = country.trim().toUpperCase();
  if (c.length !== 2) return null;
  return COUNTRY_TO_CONTINENT[c] ?? null;
}

/** Best-effort geo from Vercel (or Cloudflare) edge headers. VPN can mis-locate. */
export function getRequestCountry(headers: Headers): string | null {
  const raw =
    headers.get("x-vercel-ip-country") ||
    headers.get("cf-ipcountry") ||
    headers.get("x-country-code");
  if (raw) {
    const c = raw.trim().toUpperCase();
    if (c.length === 2 && c !== "XX" && c !== "T1") return c;
  }
  // Local / non-edge: optional stub for insights QA (never use in prod logic as truth).
  const dev = process.env.ESI_DEV_COUNTRY?.trim().toUpperCase();
  if (dev && /^[A-Z]{2}$/.test(dev)) return dev;
  return null;
}
