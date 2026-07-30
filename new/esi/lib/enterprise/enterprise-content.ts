import { CONTACT_SALES_HREF } from "@/lib/nav/site-nav";
import { buildWaitlistPath } from "@/lib/pricing/waitlist-content";

export const ENTERPRISE_CONTACT = {
  email: "support@esi.design",
  mailto: "mailto:support@esi.design",
  href: CONTACT_SALES_HREF,
} as const;

export const ENTERPRISE_WAITLIST_HREF = buildWaitlistPath("enterprise-custom");

export const enterpriseHero = {
  line: "When a studio becomes an organization, design memory should travel with the work, not restart alone.",
  body: "Design doesn’t live in one folder anymore. It moves across offices, campuses, and years of decisions. Collaboration across design still breaks into siloed drives, emailed finals, and the frustration of starting over when memory disappears.",
  closing:
    "Enterprise aims to be one Chronicle for the whole organization: collaborate on the same line and keep design memory accessible across the org, without asking people to change how they create. Growing that shared timeline is how we take the next step toward design that more people can reach.",
  invite: "If your org wants durable studio memory across campuses, we’d love to talk.",
  visualCaption: "Org · Chronicle · every campus",
} as const;

export type EnterpriseChapter = {
  id: string;
  title: string;
  body: string;
};

/** Narrative beats not a feature grid. */
export const enterpriseChapters: EnterpriseChapter[] = [
  {
    id: "silos",
    title: "Memory trapped in folders",
    body: "Every office keeps its own archive. Too often the useful version of a project is whoever remembered where it lived. When someone leaves, or a file vanishes, the team loses the design and restarts. Collaboration across design never gets a fair chance.",
  },
  {
    id: "one-chronicle",
    title: "One timeline for the organization",
    body: "Enterprise puts every studio on a shared Chronicle. Campuses stay distinct; history stays connected. Restore a moment from another office the same way you’d restore your own, so no one starts from zero.",
  },
  {
    id: "without-friction",
    title: "Governance without changing the craft",
    body: "SSO, roles, and audit are planned to sit under the work, not on top of it. Designers keep Echo, ORWRD, and INUM. Admins get the controls orgs typically need. Shared memory is how design stays accessible across the whole organization.",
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
    body: "SSO and role-based access are planned so the right people can restore the right moments. Details finalize as Enterprise opens.",
    linkLabel: "Read the docs",
    linkHref: "/docs",
  },
  {
    id: "support",
    title: "A path to humans",
    body: "Security review, DPA discussion, and dedicated support when the org needs more than self-serve.",
    linkLabel: "Contact sales",
    linkHref: ENTERPRISE_CONTACT.href,
  },
];

export const enterpriseClosing = {
  title: "Ready when the org is.",
  body: "Start with a studio pilot. Expand when the Chronicle proves itself: durable memory, easier collaboration, and a path toward design that does not disappear. Custom deployment options, security review discussion, and a real conversation.",
  primaryCta: { label: "Contact sales", href: ENTERPRISE_CONTACT.href },
  secondaryCta: { label: "Join waitlist", href: ENTERPRISE_WAITLIST_HREF },
} as const;
