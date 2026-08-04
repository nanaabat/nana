/**
 * Canonical copy for beta + Head Lead legal agreements.
 * Used by /legal pages, admin preview, and onboarding emails.
 *
 * Not legal advice: have counsel review before wide commercial use.
 */

export const COMPANY_LEGAL_NAME = "Aba, Inc";
export const COMPANY_DBA = "Esi";
export const COMPANY_SITE = "tryesi.com";

export const BETA_AGREEMENT = {
  slug: "beta-agreement",
  href: "/legal/beta-agreement",
  title: "Beta Program Agreement",
  shortTitle: "Beta Agreement",
  meta: "Confidentiality, trade secrets, IP, and participation rules for paid beta",
  lastUpdated: "July 12, 2026",
  version: "2026-07-12",
  /** Not listed on the public legal hub; full text via sign token or admin. */
  visibility: "invite_only" as const,
  emailSubject: "Esi Beta Program Agreement: please read and keep",
  summary:
    "Invite-only confidential paid beta. Product details, feedback, and access are trade secrets of Aba, Inc (Esi). Use at your own risk. This agreement protects that information because much of what we ship may not be patentable.",
} as const;

export const HEAD_LEAD_AGREEMENT = {
  slug: "head-lead-agreement",
  href: "/legal/head-lead-agreement",
  title: "Head Beta Lead Agreement",
  shortTitle: "Head Lead Contract",
  meta: "Independent contractor terms, referral pay, confidentiality, and IP assignment",
  lastUpdated: "July 12, 2026",
  version: "2026-07-12",
  /** Not listed on the public legal hub; full text via sign token or admin. */
  visibility: "invite_only" as const,
  emailSubject: "Esi Head Beta Lead Agreement: contract & confidentiality",
  summary:
    "Independent contractor agreement for Head Beta Leads: scope, agreed monthly pay per managed tester (rate set in your signed offer), one-level only, IP assignment, and confidentiality.",
} as const;

export const TEMP_ENGINEER_AGREEMENT = {
  slug: "temporary-engineer-agreement",
  href: "/legal/temporary-engineer-agreement",
  title: "Temporary Engineer Access, NDA, Confidentiality & IP Assignment Agreement",
  shortTitle: "Temp Engineer Agreement",
  meta: "Temporary access, NDA, no-sell restrictions, and IP assignment for outside engineers",
  lastUpdated: "August 4, 2026",
  version: "2026-08-04",
  visibility: "invite_only" as const,
  emailSubject: "Esi: sign temporary engineer access agreement",
  summary:
    "Temporary limited access for an outside engineer. Sign in, accept NDA, confidentiality, and IP assignment to Aba, Inc (Esi). ESI owns what we show you and everything you write or contribute. You may not use or sell that information. No Admin OS access. Company may terminate access at any time.",
} as const;

export type BetaLegalDocId = "beta_agreement" | "head_lead_agreement";

export function getBetaLegalDoc(id: BetaLegalDocId) {
  return id === "head_lead_agreement" ? HEAD_LEAD_AGREEMENT : BETA_AGREEMENT;
}

/** Absolute URL for a legal doc (for emails). */
export function absoluteLegalUrl(path: string, appUrl: string): string {
  const base = appUrl.replace(/\/$/, "");
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${base}${p}`;
}
