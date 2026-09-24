/**
 * Echo setup version bump policy (Esi / esi-test).
 *
 * INDEPENDENT (per-host tabs only):
 * - Rhino  â†’ lib/rhino/echo-setup-version.ts
 * - Revit  â†’ lib/revit/echo-setup-version.ts
 *
 * COUPLED (edit together in this file):
 * - Illustrator per-host setup
 * - EchoSetup v2 unified (all-hosts) â€” embeds Illustrator install logic
 *
 * Rule: ANY time ILLUSTRATOR_ECHO_SETUP_VERSION changes, also bump
 * ECHO_SETUP_V2_VERSION and increment ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ.
 *
 * v2 also bumps when Rhino/Revit install blocks change in echo-setup-v2.ts
 * even if those hosts' standalone versions stay the same.
 */

/** Bump when Illustrator EchoSetup auth / install behavior changes. */
export const ILLUSTRATOR_ECHO_SETUP_VERSION = "2.0.3";

/**
 * Unified all-hosts EchoSetup. Bump when Illustrator bumps (required) or when
 * any host install block in lib/echo/echo-setup-v2.ts changes.
 */
export const ECHO_SETUP_V2_VERSION = "2.3.3";

/**
 * Monotonic seq â€” increment on every coupled Illustrator + v2 bump.
 * Unit test enforces illustrator version â†” seq consistency.
 */
export const ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ = 24;

/** Ledger of the latest coupled bump (keep in sync with constants above). */
export const ECHO_ILLUSTRATOR_UNIFIED_BUMP_LEDGER = {
  seq: ECHO_ILLUSTRATOR_UNIFIED_BUMP_SEQ,
  illustrator: ILLUSTRATOR_ECHO_SETUP_VERSION,
  unified_v2: ECHO_SETUP_V2_VERSION,
} as const;
