import { ESI_DESK } from "@/lib/copy/brand";
import { FOUNDER_STORY_HREF } from "@/lib/careers/careers-content";
import { isDoudMarketingHost } from "@/lib/config/public-hosts";
import {
  DOUDING_LABEL,
  DOUDING_PATH,
  DOUDS_LABEL,
  DOUDS_PATH,
  DOUD_TRAVEL_LABEL,
  DOUD_TRAVEL_PATH,
} from "@/lib/doud/doud-surface-nav";
import { TAKE_BACK_YOUR_TIME_LABEL, TAKE_BACK_YOUR_TIME_PATH } from "@/lib/nav/marketing-signup";
import {
  ESI_CONNECT_NAV_LINKS,
  ESI_PRODUCT_NAV_LINKS,
  PUBLIC_CONNECT_NAV_LINKS,
  PUBLIC_PRODUCT_NAV_LINKS,
  type MarketingConnectNavLink,
} from "@/lib/nav/public-site-menu";

export type SiteFooterLink = {
  label: string;
  href: string;
};

export type SiteFooterSection = {
  title: string;
  links: readonly SiteFooterLink[];
};

export type SiteFooterVariant = "login" | "landing" | "review";

const footerSections = {
  product: {
    title: "Product",
    links: [
      { label: "Doud", href: "/dood" },
      { label: DOUD_TRAVEL_LABEL, href: DOUD_TRAVEL_PATH },
      { label: DOUDING_LABEL, href: DOUDING_PATH },
      { label: DOUDS_LABEL, href: DOUDS_PATH },
      { label: "II.I", href: "/dashboard" },
    ],
  },
  features: {
    title: "Features",
    links: [
      { label: "Time machine", href: "/studio" },
      { label: "Restore any moment", href: "/studio" },
      { label: "Project memory", href: DOUDS_PATH },
      { label: DOUD_TRAVEL_LABEL, href: DOUD_TRAVEL_PATH },
      { label: "CAD install", href: "/dood" },
    ],
  },
  resources: {
    title: "Resources",
    links: [
      { label: "FAQ", href: "#faq" },
      { label: "Flow", href: "/#story-flow" },
      { label: "Changelog", href: "/changelog" },
      { label: TAKE_BACK_YOUR_TIME_LABEL, href: TAKE_BACK_YOUR_TIME_PATH },
      { label: "Contact sales", href: "/contact-sales" },
      { label: "Team notes", href: "/time-travel" },
      { label: "About", href: FOUNDER_STORY_HREF },
      { label: "Careers", href: "/careers" },
      { label: "Legal hub", href: "/legal" },
      { label: "Begin", href: "/begin" },
    ],
  },
  platform: {
    title: "Platform",
    links: [
      { label: "Web workspace", href: "/begin" },
      { label: ESI_DESK, href: "/download/desktop" },
      { label: "Doud", href: "/dood" },
      { label: "Pair a folder", href: "/#desktop" },
      { label: "Sign in", href: "/login" },
      { label: "Get started", href: "/begin" },
    ],
  },
  legal: {
    title: "Legal",
    links: [
      { label: "Privacy", href: "/legal/privacy" },
      { label: "Terms", href: "/legal/terms" },
      { label: "Installer agreement", href: "/legal/installer-agreement" },
      { label: "Usage limits", href: "/legal/usage-limits" },
    ],
  },
} as const;

/** Reviewer pages stay signed-out. Auth entry points are omitted. */
function reviewHref(link: SiteFooterLink): string | null {
  if (
    link.label === "Sign in" ||
    link.label === "Begin" ||
    link.label === "Get started" ||
    link.label === "Web workspace" ||
    link.href === "/login" ||
    link.href === "/begin" ||
    link.href === "/signup" ||
    link.href === "/welcome"
  ) {
    return null;
  }
  if (link.label === "CAD install") return "/api/yc/doud/download";
  if (link.href === "/dood") return TAKE_BACK_YOUR_TIME_PATH;
  if (link.href === "/dashboard") return DOUDING_PATH;
  if (link.href === "/studio") return DOUD_TRAVEL_PATH;
  if (link.href === DOUDS_PATH || link.label === DOUDS_LABEL) return "/vault";
  if (link.href === "#faq") return "/docs";
  return link.href;
}

function withVariant(links: readonly SiteFooterLink[], variant: SiteFooterVariant): SiteFooterLink[] {
  return links.flatMap((link) => {
    if (variant === "review") {
      const href = reviewHref(link);
      return href ? [{ ...link, href }] : [];
    }
    if (variant === "login") {
      if (link.label === "Sign in" || link.label === "Begin") {
        return { ...link, href: "#esi-login-heading" };
      }
      if (link.href === "#faq") return { ...link, href: "/login#faq" };
      return link;
    }

    if (link.href === "#faq") return { ...link, href: "/docs" };
    if (link.label === "Sign in") return { ...link, href: "/login" };
    if (link.label === "Begin" || link.label === "Get started") return { ...link, href: "/begin" };
    return link;
  });
}

/** Real legal pages shared by both marketing hosts. */
const MARKETING_LEGAL_LINKS: readonly SiteFooterLink[] = [
  { label: "Privacy", href: "/legal/privacy" },
  { label: "Terms", href: "/legal/terms" },
];

function connectFooterLinks(links: readonly MarketingConnectNavLink[]): SiteFooterLink[] {
  return links.flatMap((link) => {
    if (link.id !== "instagram" && link.id !== "x" && link.id !== "iii" && link.id !== "vault") {
      return [];
    }
    const label = link.id === "iii" || link.id === "vault" ? (link.display ?? link.label) : link.label;
    return [{ label, href: link.href }];
  });
}

function marketingFooter(kind: "esi" | "doud"): SiteFooterSection[] {
  const explore = kind === "doud" ? PUBLIC_PRODUCT_NAV_LINKS : ESI_PRODUCT_NAV_LINKS;
  const connect = kind === "doud" ? PUBLIC_CONNECT_NAV_LINKS : ESI_CONNECT_NAV_LINKS;
  return [
    {
      title: "Explore",
      links: explore.map((link) => ({ label: link.label, href: link.href })),
    },
    { title: "Connect", links: connectFooterLinks(connect) },
    { title: "Legal", links: MARKETING_LEGAL_LINKS.map((link) => ({ ...link })) },
  ];
}

export function getEsiSiteFooterSections(
  variant: SiteFooterVariant = "login",
  host?: string | null,
): SiteFooterSection[] {
  if (variant === "landing") {
    return marketingFooter(isDoudMarketingHost(host) ? "doud" : "esi");
  }
  return Object.values(footerSections).map((block) => ({
    title: block.title,
    links: withVariant(block.links, variant),
  }));
}

/** @deprecated Use getEsiSiteFooterSections kept for any legacy callers */
export function getEsiSiteFooterTracks(variant: SiteFooterVariant = "login") {
  const sections = getEsiSiteFooterSections(variant);
  return [{ sections }];
}

export const esiSiteFooter = {
  poweredBy: "aba",
  copyright: "© 2026 aba",
  marketingCopyright: "© 2026 Aba HQ, Inc.",
} as const;
