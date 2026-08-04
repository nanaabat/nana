/**
 * Public vs invite-only legal documents.
 * Invite-only docs are not listed in the public legal hub; full text requires
 * a valid sign token or an admin session.
 */

export const TERMS_OF_SERVICE = {
  slug: "terms",
  href: "/legal/terms",
  title: "Terms of Service",
  shortTitle: "Terms",
  version: "2026-07-12",
  lastUpdated: "July 12, 2026",
  visibility: "public",
} as const;

export const PRIVACY_POLICY = {
  slug: "privacy",
  href: "/legal/privacy",
  title: "Privacy Policy",
  shortTitle: "Privacy",
  version: "2026-07-12",
  lastUpdated: "July 12, 2026",
  visibility: "public",
} as const;

export type LegalDocVisibility = "public" | "invite_only";

export type LegalAcceptanceSource =
  | "signup"
  | "checkout"
  | "beta_sign"
  | "head_lead_sign"
  | "head_lead_apply"
  | "admin"
  | "temp_engineer_sign";
