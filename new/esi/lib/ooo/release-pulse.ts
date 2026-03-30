/**
 * **Per-release:** which Echo pillars had a **major** bump in this deploy.
 * Edit this array when you ship; drives `release_pulse` on `GET /api/ooo/engine-manifest`.
 *
 * - `[]` → pulse **Still** (no pillar majors bumped — patches/docs only).
 * - `["map"]` → **Atlas**, etc. See `resolveOOOPulseCodename` in `pulse-codename.ts`.
 *
 * Current default: all five → **Echo** pulse (full stack) until you tune per deploy.
 *
 * @see docs/ooo-pulse-codenames.md
 */

import { resolveOOOPulseCodename, type OOOPulsePillar } from "@/lib/ooo/pulse-codename";

/** Bump list for *this* web deploy (source of truth for designer-facing pulse in API + desktop). */
export const OOO_RELEASE_BUMPED_PILLARS: readonly OOOPulsePillar[] = [
  "fs",
  "commit",
  "map",
  "ptr",
  "merge",
];

export function buildOOOReleasePulsePayload() {
  return resolveOOOPulseCodename(new Set(OOO_RELEASE_BUMPED_PILLARS));
}
