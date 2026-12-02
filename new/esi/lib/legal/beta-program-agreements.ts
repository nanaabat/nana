/**
 * Canonical copy for beta + Head Lead legal agreements.
 * Used by /legal pages, admin preview, and onboarding emails.
 *
 * Not legal advice: have counsel review before wide commercial use.
 */

export const COMPANY_LEGAL_NAME = "Aba HQ, Inc.";
export const COMPANY_DBA = "Doud";
export const COMPANY_SITE = "www.wedoudin.com";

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
  emailSubject: "Doud Beta Program Agreement: please read and keep",
  summary:
    "Invite-only confidential paid beta. Product details, feedback, and access are trade secrets of Aba HQ, Inc. (Doud). Use at your own risk. This agreement protects that information because much of what we ship may not be patentable.",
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
  emailSubject: "Doud Head Beta Lead Agreement: contract and confidentiality",
  summary:
    "Independent contractor agreement for Head Beta Leads: scope, agreed monthly pay per managed tester (rate set in your signed offer), one-level only, IP assignment, and confidentiality.",
} as const;

export const TEMP_ENGINEER_AGREEMENT = {
  slug: "temporary-engineer-agreement",
  href: "/legal/temporary-engineer-agreement",
  title:
    "Temporary Technical Assistance Agreement (Volunteer, NDA, Confidentiality & IP)",
  shortTitle: "Temporary Technical Assistance Agreement",
  meta: "Volunteer unpaid temporary technical assistance: not employment; NDA and IP protect Aba HQ, Inc. (Doud)",
  lastUpdated: "August 4, 2026",
  version: "2026-08-04.5",
  visibility: "invite_only" as const,
  emailSubject: "Doud: sign temporary technical assistance agreement",
  summary:
    "Volunteer / unpaid temporary technical assistance only. Not employment. Sign in, accept NDA, confidentiality, and IP assignment so Aba HQ, Inc. (Doud) keeps what you see and what you contribute. No use or sale of that information. No Admin OS. Access is revocable anytime.",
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
