import { ESI_DESK } from "@/lib/copy/brand";

export type SiteFooterLink = {
  label: string;
  href: string;
};

export type SiteFooterSection = {
  title: string;
  links: readonly SiteFooterLink[];
};

export type SiteFooterVariant = "login" | "landing";

const footerSections = {
  product: {
    title: "Product",
    links: [
      { label: "Esi", href: "/" },
      { label: "ECHO", href: "/product/echo" },
      { label: "ORWRD", href: "/product/orwrd" },
      { label: "INUM", href: "/product/inum" },
      { label: "MIST", href: "/product/mist" },
      { label: "Contact sales", href: "/contact-sales" },
      { label: "Echo setup", href: "/echo" },
      { label: "Echo seals", href: "/echo/seals" },
      { label: "Pricing", href: "/pricing" },
      { label: ESI_DESK, href: "/download/desktop" },
      { label: "Live demo", href: "/explore" },
    ],
  },
  features: {
    title: "Features",
    links: [
      { label: "Past → present", href: "/product/echo" },
      { label: "Present → future", href: "/product/orwrd" },
      { label: "CAD multiverse", href: "/product/inum" },
      { label: "Collaboration", href: "/product/mist" },
      { label: "Restore any moment", href: "/product/echo" },
    ],
  },
  resources: {
    title: "Resources",
    links: [
      { label: "FAQ", href: "#faq" },
      { label: "Flow", href: "/#story-flow" },
      { label: "Changelog", href: "/changelog" },
      { label: "Team notes", href: "/time-travel" },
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
      { label: "Echo for Rhino", href: "/echo" },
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

function withVariant(links: readonly SiteFooterLink[], variant: SiteFooterVariant): SiteFooterLink[] {
  return links.map((link) => {
    if (variant === "login") {
      if (link.label === "Sign in" || link.label === "Begin") {
        return { ...link, href: "#esi-login-heading" };
      }
      if (link.href === "#faq") return { ...link, href: "/login#faq" };
      return link;
    }

    if (link.href === "#faq") return { ...link, href: "/pricing#faq" };
    if (link.label === "Sign in") return { ...link, href: "/login" };
    if (link.label === "Begin" || link.label === "Get started") return { ...link, href: "/begin" };
    return link;
  });
}

export function getEsiSiteFooterSections(variant: SiteFooterVariant = "login"): SiteFooterSection[] {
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
} as const;
