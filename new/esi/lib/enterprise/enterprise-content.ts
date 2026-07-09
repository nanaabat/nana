import { CONTACT_SALES_HREF } from "@/lib/nav/site-nav";
import { buildWaitlistPath } from "@/lib/pricing/waitlist-content";

export const ENTERPRISE_CONTACT = {
  email: "support@esi.design",
  mailto: "mailto:support@esi.design",
  href: CONTACT_SALES_HREF,
} as const;

export const ENTERPRISE_WAITLIST_HREF = buildWaitlistPath("enterprise");

export const enterpriseHero = {
  line: "When a studio becomes an organization, memory should travel with it.",
  body: "Design doesn’t live in one folder anymore. It moves across offices, campuses, and years of decisions — and most of that history still disappears into siloed drives.",
  closing:
    "Enterprise is one Chronicle for the whole organization: restore any campus, any moment, without asking people to change how they create.",
  invite: "If your org can’t afford to lose studio memory, we’d love to talk.",
  visualCaption: "Org · Chronicle · every campus",
} as const;

export type EnterpriseChapter = {
  id: string;
  title: string;
  body: string;
};

/** Narrative beats — not a feature grid. */
export const enterpriseChapters: EnterpriseChapter[] = [
  {
    id: "silos",
    title: "Memory trapped in folders",
    body: "Every office keeps its own archive. The best version of a project is whoever remembered where it lived. When someone leaves, the timeline leaves with them.",
  },
  {
    id: "one-chronicle",
    title: "One timeline for the organization",
    body: "Enterprise puts every studio on a shared Chronicle. Campuses stay distinct; history stays connected. Restore a moment from another office the same way you’d restore your own.",
  },
  {
    id: "without-friction",
    title: "Governance without changing the craft",
    body: "SSO, roles, and audit sit under the work — not on top of it. Designers keep Echo, ORWRD, and INUM. Admins get the controls orgs actually need.",
  },
];

export type EnterprisePillar = {
  id: string;
  title: string;
  body: string;
  linkLabel: string;
  linkHref: string;
};

export const enterprisePillars: EnterprisePillar[] = [
  {
    id: "org-chronicle",
    title: "Org-wide Chronicle",
    body: "One design timeline across studios and campuses. Memory isn’t trapped in a single project folder.",
    linkLabel: "See pricing",
    linkHref: "/pricing",
  },
  {
    id: "identity",
    title: "Identity & access",
    body: "SSO into every vault. Role-based access so the right people restore the right moments.",
    linkLabel: "Read the docs",
    linkHref: "/docs",
  },
  {
    id: "support",
    title: "A path to humans",
    body: "Security review, DPA, and dedicated support when the org needs more than self-serve.",
    linkLabel: "Contact sales",
    linkHref: ENTERPRISE_CONTACT.href,
  },
];

export const enterpriseClosing = {
  title: "Ready when the org is.",
  body: "Start with a studio pilot. Expand when the Chronicle proves itself — with custom deployment options, security review, and a real conversation.",
  primaryCta: { label: "Contact sales", href: ENTERPRISE_CONTACT.href },
  secondaryCta: { label: "Join waitlist", href: ENTERPRISE_WAITLIST_HREF },
} as const;
