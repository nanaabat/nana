/**
 * GOS lane helpers — CAD design directions + concurrent Seal auto-lanes.
 */

import { GOS_LANE_MAIN } from "@/lib/gos/types";

const LANE_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/;

export function normalizeGosLaneKey(raw: string | null | undefined): string {
  const s = String(raw ?? GOS_LANE_MAIN).trim() || GOS_LANE_MAIN;
  if (!LANE_RE.test(s)) {
    throw new Error(
      "lane_key must be 1-128 chars: letters, numbers, . _ : - (start alphanumeric)"
    );
  }
  return s;
}

/** System lane when a Seal loses the tip race on the requested lane. */
export function gosConcurrentLaneKey(actorUserId: string): string {
  const short = String(actorUserId || "anon")
    .replace(/-/g, "")
    .slice(0, 8)
    .toLowerCase();
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return normalizeGosLaneKey(`concurrent-${short}-${stamp}`);
}

export function isGosMainLane(laneKey: string): boolean {
  return normalizeGosLaneKey(laneKey) === GOS_LANE_MAIN;
}
