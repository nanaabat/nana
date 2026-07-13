import { isEmailAdmin } from "@/lib/auth/require-admin";
import { isBetaEngineerUser } from "@/lib/beta/membership";
import {
  getFeatureFlag,
  listFlagGrantEmails,
  type FeatureFlag,
} from "@/lib/db/feature-flags";
import {
  RING_RANK,
  passesGeo,
  passesRing,
  travelStageRank,
} from "@/lib/features/evaluate";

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

export {
  describeAudience,
  passesGeo,
  passesRing,
  travelStageRank,
  RING_RANK,
} from "@/lib/features/evaluate";

/**
 * Server-side feature ring evaluation.
 * Order: enabled → ring → geo.
 * Staff, email allowlist, and paid beta skip geo (dogfood / beta downloads worldwide).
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
  // Staff, allowlist, and paid beta skip geo so dogfood / beta downloads work worldwide.
  const geo = passesGeo(flag, country, {
    bypassGeo: isStaff || onAllowlist || isBeta,
  });
  if (!geo.ok) return { allowed: false, reason: geo.reason, flag };

  return { allowed: true, reason: `${ring.reason}+${geo.reason}`, flag };
}
