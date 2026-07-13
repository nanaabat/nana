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

function passesRing(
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
  // beta
  if (isBeta || onAllowlist) return { ok: true, reason: isBeta ? "beta" : "allowlist" };
  return { ok: false, reason: "beta_only" };
}

function passesGeo(
  flag: FeatureFlag,
  country: string | null,
): { ok: boolean; reason: string } {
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

/**
 * Server-side feature ring evaluation.
 * Order: enabled → ring → geo (empty geo lists = worldwide for that ring).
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
  const geo = passesGeo(flag, country);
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
