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
      { label: "Pricing", href: "/pricing" },
      { label: ESI_DESK, href: "/download/desktop" },
      { label: "Live demo", href: "/demo" },
    ],
  },
  features: {
    title: "Features",
    links: [
      { label: "Version timeline", href: "/#workspace" },
      { label: "Inherit", href: "/#story-inherit" },
      { label: "Rejoin", href: "/#story-rejoin" },
      { label: "Fork", href: "/#story-fork" },
      { label: "Restore any moment", href: "/#workspace" },
    ],
  },
  resources: {
    title: "Resources",
    links: [
      { label: "FAQ", href: "#faq" },
      { label: "Flow", href: "/#story-inherit" },
      { label: "Changelog", href: "/changelog" },
      { label: "Team notes", href: "/time-travel" },
      { label: "Join us", href: "/join" },
      { label: "Legal hub", href: "/legal" },
      { label: "Begin", href: "/beta" },
    ],
  },
  platform: {
    title: "Platform",
    links: [
      { label: "Web workspace", href: "/begin" },
      { label: ESI_DESK, href: "/download/desktop" },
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
      { label: "Usage limits", href: "#pricing" },
    ],
  },
} as const;

function withVariant(links: readonly SiteFooterLink[], variant: SiteFooterVariant): SiteFooterLink[] {
  return links.map((link) => {
    if (variant === "login") {
      if (link.label === "Sign in" || link.label === "Begin") {
        return { ...link, href: "#esi-login-heading" };
      }
      return link;
    }

    if (link.href === "#pricing") return { ...link, href: "/pricing" };
    if (link.href === "#faq") return { ...link, href: "/login#faq" };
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

/** @deprecated Use getEsiSiteFooterSections — kept for any legacy callers */
export function getEsiSiteFooterTracks(variant: SiteFooterVariant = "login") {
  const sections = getEsiSiteFooterSections(variant);
  return [{ sections }];
}

export const esiSiteFooter = {
  poweredBy: "aba",
  copyright: "© 2026 aba",
} as const;
