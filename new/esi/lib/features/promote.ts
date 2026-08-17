/**
 * Feature promote / rollback — audience progression on a host DB.
 * Distinct from GitHub "Promote to tryesi.com" (build alias).
 */

import type { FeatureFlag, FeatureRing, FeatureTravelStage } from "@/lib/db/feature-flags";
import { RING_RANK, travelStageRank } from "@/lib/features/evaluate";

export { nextPromoteIsPublic } from "@/lib/features/evaluate";

const RING_STEPS: FeatureRing[] = ["off", "staff", "allowlist", "beta", "public"];
const TRAVEL_STEPS: FeatureTravelStage[] = [
  "started",
  "on_test",
  "on_beta",
  "rings_configured",
  "on_prod",
];

export type FeaturePromotePatch = {
  enabled?: boolean;
  default_ring?: FeatureRing;
  travel_stage?: FeatureTravelStage;
};

export type FeaturePromoteResult =
  | { ok: true; patch: FeaturePromotePatch; summary: string }
  | { ok: false; error: string };

/** Runtime guards for widening to audience ring `public`. */
export type FeaturePublicPromoteGuards = {
  isReleaseOwner: boolean;
  tryesiEvidence: boolean;
};

function nextRing(ring: FeatureRing): FeatureRing | null {
  const i = RING_STEPS.indexOf(ring);
  if (i < 0 || i >= RING_STEPS.length - 1) return null;
  return RING_STEPS[i + 1]!;
}

function prevRing(ring: FeatureRing): FeatureRing | null {
  const i = RING_STEPS.indexOf(ring);
  if (i <= 0) return null;
  return RING_STEPS[i - 1]!;
}

function nextTravel(stage: FeatureTravelStage): FeatureTravelStage | null {
  const i = TRAVEL_STEPS.indexOf(stage);
  if (i < 0 || i >= TRAVEL_STEPS.length - 1) return null;
  return TRAVEL_STEPS[i + 1]!;
}

function prevTravel(stage: FeatureTravelStage): FeatureTravelStage | null {
  const i = TRAVEL_STEPS.indexOf(stage);
  if (i <= 0) return null;
  return TRAVEL_STEPS[i - 1]!;
}

/**
 * Hard guards when a patch would set audience ring to `public`.
 * - Release owner (ESI_FEATURE_RELEASE_OWNERS) required
 * - Travel must have reached on_prod (tryesi travel note)
 * - tryesi Promote evidence (env stamp or release_promote_events)
 */
export type FeaturePromoteBlock = Extract<FeaturePromoteResult, { ok: false }>;

/** Returns a block reason when widening to `public` is not allowed; otherwise null. */
export function assertPublicRingAllowed(
  flag: FeatureFlag,
  nextRingValue: FeatureRing | undefined,
  guards: FeaturePublicPromoteGuards,
): FeaturePromoteBlock | null {
  if (nextRingValue !== "public") return null;
  if (flag.default_ring === "public") return null;

  if (!guards.isReleaseOwner) {
    return {
      ok: false,
      error:
        "Only Feature release owners (ESI_FEATURE_RELEASE_OWNERS) may Feature-promote to public.",
    };
  }
  if (travelStageRank(flag.travel_stage) < travelStageRank("on_prod")) {
    return {
      ok: false,
      error:
        "Cannot Feature-promote to public until travel reaches on_prod (tryesi.com travel note).",
    };
  }
  if (!guards.tryesiEvidence) {
    return {
      ok: false,
      error:
        "Cannot Feature-promote to public until a tryesi.com Promote stamp exists (ESI_LAST_TRYESI_PROMOTE_AT or release_promote_events).",
    };
  }
  return null;
}

/**
 * Advance one step toward public GA on this DB.
 * Travel advances until on_prod; then ring widens (staff → allowlist → beta → public).
 * Hard guards for public: release owner + on_prod travel + tryesi Promote evidence.
 */
export function planFeaturePromote(
  flag: FeatureFlag,
  guards: FeaturePublicPromoteGuards = { isReleaseOwner: false, tryesiEvidence: false },
): FeaturePromoteResult {
  if (!flag.enabled) {
    return {
      ok: true,
      patch: { enabled: true, default_ring: flag.default_ring === "off" ? "staff" : flag.default_ring },
      summary: "Re-enabled kill switch (Feature promote).",
    };
  }

  if (travelStageRank(flag.travel_stage) < travelStageRank("on_prod")) {
    const travel = nextTravel(flag.travel_stage);
    if (!travel) {
      return { ok: false, error: "Cannot advance travel stage." };
    }
    const ring =
      flag.default_ring === "off" || RING_RANK[flag.default_ring] < RING_RANK.staff
        ? "staff"
        : flag.default_ring;
    return {
      ok: true,
      patch: { travel_stage: travel, default_ring: ring },
      summary: `Feature promote: travel → ${travel} (ring ${ring}).`,
    };
  }

  const ring = nextRing(flag.default_ring === "off" ? "staff" : flag.default_ring);
  if (!ring) {
    return { ok: false, error: "Already at public. No further Feature promote." };
  }

  const blocked = assertPublicRingAllowed(flag, ring, guards);
  if (blocked) return blocked;

  return {
    ok: true,
    patch: { default_ring: ring },
    summary: `Feature promote: audience ring → ${ring}.`,
  };
}

/** Narrow audience one step (or disable). Does not move tryesi.com. */
export function planFeatureRollback(flag: FeatureFlag): FeaturePromoteResult {
  if (!flag.enabled) {
    return { ok: false, error: "Already disabled." };
  }
  if (flag.default_ring !== "off" && RING_RANK[flag.default_ring] > RING_RANK.staff) {
    const ring = prevRing(flag.default_ring);
    if (!ring) return { ok: false, error: "Cannot narrow ring." };
    return {
      ok: true,
      patch: { default_ring: ring },
      summary: `Feature rollback: audience ring → ${ring}.`,
    };
  }
  if (flag.default_ring === "staff" || flag.default_ring === "off") {
    return {
      ok: true,
      patch: { enabled: false, default_ring: "off" },
      summary: "Feature rollback: kill switch off.",
    };
  }
  const travel = prevTravel(flag.travel_stage);
  if (!travel) {
    return {
      ok: true,
      patch: { enabled: false, default_ring: "off" },
      summary: "Feature rollback: kill switch off.",
    };
  }
  return {
    ok: true,
    patch: { travel_stage: travel },
    summary: `Feature rollback: travel → ${travel}.`,
  };
}
