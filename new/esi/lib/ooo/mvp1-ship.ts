/**
 * OOO MVP 1 — what Esi ships on the platform today (Rhino spatial + Chronicle + Jump path).
 * Technical bundle pin remains OOO-ECHO-r1; product label is OOO MVP 1.
 *
 * @see ../../../../ooo/docs/mvp1-sub-stages.md
 */

/** Canonical bundle id for MVP 1 ship (maps to Echo r1 pins). */
export const OOO_MVP1_BUNDLE_ID = "OOO-ECHO-r1" as const;

export const OOO_MVP1_SHIP = {
  id: OOO_MVP1_BUNDLE_ID,
  label: "OOO MVP 1",
  tagline: "Spatial Chronicle + Jump on Esi",
  scope: "Rhino capture, History, Land (1A–1F)",
  platform: "Esi",
} as const;

/** During MVP 1 ship, hide non-ship engine tiers (e.g. Moment SKU). */
export const OOO_MVP1_SHIP_ONLY = true;
