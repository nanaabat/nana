import { isEmailAdmin } from "@/lib/auth/require-admin";
import { isBetaEngineerUser } from "@/lib/beta/membership";
import {
  getFeatureFlag,
  listFlagGrantEmails,
  type FeatureFlag,
  type FeatureRing,
  type FeatureTravelStage,
} from "@/lib/db/feature-flags";
import { countryToContinent } from "@/lib/geo/request-country";

export type FeatureEvalContext = {
  email?: string | null;
  userId?: string | null;
  country?: string | null;
};

export type FeatureEvalResult = {
  allowed: boolean;
  reason: string;
  flag: FeatureFlag | null;
};

const RING_RANK: Record<FeatureRing, number> = {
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
  // Staff always clears identity rings (still subject to enabled kill switch).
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

export function passesGeo(
  flag: FeatureFlag,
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

/** Plain-language audience summary for Admin UI. */
export function describeAudience(flag: FeatureFlag): string {
  if (!flag.enabled) return "Nobody — flag is off (kill switch).";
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
  return `${ringText[ring]} Staff and allowlisted emails always skip the country filter. ${geo}`;
}

/**
 * Server-side feature ring evaluation.
 * Order: enabled → ring → geo.
 * Staff and email allowlist skip geo (so admins can dogfood when a country list is set).
 */
export async function isFeatureEnabled(
  key: string,
  ctx: FeatureEvalContext = {},
): Promise<FeatureEvalResult> {
  const flag = await getFeatureFlag(key);
  if (!flag) return { allowed: false, reason: "unknown_flag", flag: null };
  if (!flag.enabled) return { allowed: false, reason: "disabled", flag };

  const email = ctx.email?.trim().toLowerCase() || null;
  const userId = ctx.userId?.trim() || null;
  const isStaff = email ? await isEmailAdmin(email) : false;
  const isBeta =
    email && userId ? await isBetaEngineerUser(userId, email) : false;
  const grants = await listFlagGrantEmails(flag.key);
  const onAllowlist = email ? grants.includes(email) : false;

  const ring = passesRing(flag.default_ring, email, isStaff, isBeta, onAllowlist);
  if (!ring.ok) return { allowed: false, reason: ring.reason, flag };

  const country = ctx.country?.trim().toUpperCase() || null;
  const geo = passesGeo(flag, country, { bypassGeo: isStaff || onAllowlist });
  if (!geo.ok) return { allowed: false, reason: geo.reason, flag };

  return { allowed: true, reason: `${ring.reason}+${geo.reason}`, flag };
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

export { RING_RANK };
