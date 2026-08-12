/**
 * Pure feature-ring helpers - safe for client components.
 * Keep server-only evaluation in `flags.ts` (`isFeatureEnabled`).
 */

import { countryToContinent } from "@/lib/geo/request-country";
import type { FeatureFlag, FeatureRing, FeatureTravelStage } from "@/lib/db/feature-flags";

export const RING_RANK: Record<FeatureRing, number> = {
  off: 0,
  staff: 1,
  allowlist: 2,
  beta: 3,
  public: 4,
};

export function passesRing(
  ring: FeatureRing,
  email: string | null,
  isStaff: boolean,
  isBeta: boolean,
  onAllowlist: boolean,
): { ok: boolean; reason: string } {
  if (ring === "off") return { ok: false, reason: "ring_off" };
  if (ring === "public") return { ok: true, reason: "ring_public" };
  if (!email) return { ok: false, reason: "sign_in_required" };
  if (isStaff) return { ok: true, reason: "staff" };
  if (ring === "staff") return { ok: false, reason: "staff_only" };
  if (ring === "allowlist") {
    return onAllowlist
      ? { ok: true, reason: "allowlist" }
      : { ok: false, reason: "allowlist_only" };
  }
  if (isBeta || onAllowlist) return { ok: true, reason: isBeta ? "beta" : "allowlist" };
  return { ok: false, reason: "beta_only" };
}

export type GeoFlagSlice = Pick<FeatureFlag, "countries" | "continents">;

export function passesGeo(
  flag: GeoFlagSlice,
  country: string | null,
  opts: { bypassGeo: boolean } = { bypassGeo: false },
): { ok: boolean; reason: string } {
  if (opts.bypassGeo) return { ok: true, reason: "geo_bypass" };
  const needCountries = flag.countries.length > 0;
  const needContinents = flag.continents.length > 0;
  if (!needCountries && !needContinents) return { ok: true, reason: "geo_open" };
  if (!country) return { ok: false, reason: "geo_unknown" };
  if (needCountries && flag.countries.includes(country)) {
    return { ok: true, reason: "geo_country" };
  }
  const continent = countryToContinent(country);
  if (needContinents && continent && flag.continents.includes(continent)) {
    return { ok: true, reason: "geo_continent" };
  }
  return { ok: false, reason: "geo_blocked" };
}

export type AudienceFlagSlice = Pick<
  FeatureFlag,
  "enabled" | "default_ring" | "countries" | "continents"
>;

/** Plain-language audience summary for Admin UI (client-safe). */
export function describeAudience(flag: AudienceFlagSlice): string {
  if (!flag.enabled) return "Nobody: flag is off (kill switch).";
  const ring = flag.default_ring;
  const ringText: Record<FeatureRing, string> = {
    off: "Nobody (ring is off).",
    staff: "Staff / admins only.",
    allowlist: "Staff + people on the email list.",
    beta: "Staff + email list + paid beta members.",
    public: "Anyone signed in who also passes geography (if set).",
  };
  const geo =
    flag.countries.length === 0 && flag.continents.length === 0
      ? "No country filter (worldwide for that ring)."
      : [
          flag.continents.length ? `Continents: ${flag.continents.join(", ")}` : null,
          flag.countries.length ? `Countries: ${flag.countries.join(", ")}` : null,
        ]
          .filter(Boolean)
          .join(" · ");
  return `${ringText[ring]} Staff, allowlisted emails, and paid beta members always skip the country filter. ${geo}`;
}

export function travelStageRank(stage: FeatureTravelStage): number {
  const order: FeatureTravelStage[] = [
    "started",
    "on_test",
    "on_beta",
    "rings_configured",
    "on_prod",
  ];
  return order.indexOf(stage);
}

/** True when the next Feature promote step would set ring to public. */
export function nextPromoteIsPublic(
  flag: Pick<FeatureFlag, "enabled" | "travel_stage" | "default_ring">,
): boolean {
  if (!flag.enabled) return false;
  if (travelStageRank(flag.travel_stage) < travelStageRank("on_prod")) return false;
  const steps: FeatureRing[] = ["off", "staff", "allowlist", "beta", "public"];
  const current = flag.default_ring === "off" ? "staff" : flag.default_ring;
  const i = steps.indexOf(current);
  if (i < 0 || i >= steps.length - 1) return false;
  return steps[i + 1] === "public";
}
