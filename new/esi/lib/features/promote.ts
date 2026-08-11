/**
 * Feature promote / rollback — audience progression on a host DB.
 * Distinct from GitHub "Promote to tryesi.com" (build alias).
 */

import type { FeatureFlag, FeatureRing, FeatureTravelStage } from "@/lib/db/feature-flags";
import { RING_RANK, travelStageRank } from "@/lib/features/evaluate";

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
 * Advance one step toward public GA on this DB.
 * Travel advances until on_prod; then ring widens (staff → allowlist → beta → public).
 * Hard guard: never jump to public unless travel has reached on_test.
 */
export function planFeaturePromote(flag: FeatureFlag): FeaturePromoteResult {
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
  if (ring === "public" && travelStageRank(flag.travel_stage) < travelStageRank("on_test")) {
    return {
      ok: false,
      error: "Cannot Feature-promote to public until travel reaches on_test (m7k9n2 QA).",
    };
  }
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
