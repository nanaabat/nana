/**
 * OOO ORWD MVP — bundled with Echo on the same subscription.
 * Technical bundle pin: OOO-ORWD-r0; ships on esi-test after G2 Rhino pass.
 *
 * @see ../../../../ooo/docs/forward-mvp-sub-stages.md
 */

import { OOO_ECHO_BUNDLE_ID } from "@/lib/ooo/echo-model";
import { OOO_ORWD_BUNDLE_ID } from "@/lib/ooo/forward-model";

/** Canonical bundle id for ORWD MVP (R&D revision 0 until G2 ship). */
export const OOO_ORWD_MVP_BUNDLE_ID = OOO_ORWD_BUNDLE_ID;

/** @deprecated Prefer OOO_ORWD_MVP_BUNDLE_ID */
export const OOO_FORWARD_MVP_BUNDLE_ID = OOO_ORWD_MVP_BUNDLE_ID;

/** Echo + ORWD pair — one product, one subscription. */
export const OOO_ORWD_MVP_PAIR_ID = `${OOO_ECHO_BUNDLE_ID} + ${OOO_ORWD_BUNDLE_ID}` as const;

/** @deprecated Prefer OOO_ORWD_MVP_PAIR_ID */
export const OOO_FORWARD_MVP_PAIR_ID = OOO_ORWD_MVP_PAIR_ID;

export const OOO_ORWD_MVP_SHIP = {
  id: OOO_ORWD_MVP_BUNDLE_ID,
  label: "ORWD",
  tagline: "Pattern intelligence + forward travel — bundled with Echo",
  scope: "Rhino wedge: branch, explore, Land, suggest (2A–2F)",
  platform: "Esi",
  bundled_with: OOO_ECHO_BUNDLE_ID,
  pair_id: OOO_ORWD_MVP_PAIR_ID,
  prerequisite: "Rhino G1 (Echo ship)",
  prerequisite_setup: "EchoSetup",
  setup_model_id: "orwd-setup-r0",
  ship_gate: "G2 Rhino → esi-test → main",
} as const;

/** @deprecated Prefer OOO_ORWD_MVP_SHIP */
export const OOO_FORWARD_MVP_SHIP = OOO_ORWD_MVP_SHIP;

/** ORWD beta on esi-test — 2A explore testable; 2E suggest stub ships with Echo chronicle. */
export const OOO_ORWD_MVP_SHIP_ENABLED = true;

/** @deprecated Prefer OOO_ORWD_MVP_SHIP_ENABLED */
export const OOO_FORWARD_MVP_SHIP_ENABLED = OOO_ORWD_MVP_SHIP_ENABLED;
