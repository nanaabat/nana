import { ESI_VAULT_WEB_URL } from "@/lib/config/public-hosts";
import { DOUDING_LABEL, DOUDS_LABEL } from "@/lib/doud/doud-surface-nav";
import { DOUD_II1_CONNECT_PROFILE_PATH } from "@/lib/nav/marketing-connect-href";
import {
  DOUD_INSTAGRAM_HREF,
  DOUD_X_HREF,
  PUBLIC_PRODUCT_NAV_LINKS,
} from "@/lib/nav/public-site-menu";
import { CONTACT_SALES_HREF } from "@/lib/nav/site-nav";

export type SiteFooterLink = {
  label: string;
  href: string;
};

export type SiteFooterSection = {
  title: string;
  links: readonly SiteFooterLink[];
};

export type SiteFooterVariant = "login" | "landing" | "review";

const sharedFooterSections: readonly SiteFooterSection[] = [
  {
    title: "Explore",
    links: PUBLIC_PRODUCT_NAV_LINKS.map((link) => ({ label: link.label, href: link.href })),
  },
  {
    title: "Connect",
    links: [
      { label: "Instagram", href: DOUD_INSTAGRAM_HREF },
      { label: "X", href: DOUD_X_HREF },
      { label: DOUDING_LABEL, href: DOUD_II1_CONNECT_PROFILE_PATH },
      { label: DOUDS_LABEL, href: ESI_VAULT_WEB_URL },
      { label: "Contact", href: CONTACT_SALES_HREF },
      { label: "Sign in", href: "/login" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy", href: "/legal/privacy" },
      { label: "Terms", href: "/legal/terms" },
    ],
  },
];

/** Same columns on landing, sign-in, reviewer, legal, and contact pages. */
export function getEsiSiteFooterSections(_variant: SiteFooterVariant = "login"): SiteFooterSection[] {
  return sharedFooterSections.map((block) => ({
    title: block.title,
    links: block.links.map((link) => ({ ...link })),
  }));
}

/** @deprecated Use getEsiSiteFooterSections kept for any legacy callers */
export function getEsiSiteFooterTracks(variant: SiteFooterVariant = "login") {
  const sections = getEsiSiteFooterSections(variant);
  return [{ sections }];
}

export const esiSiteFooter = {
  copyright: "© 2026 Aba HQ, Inc.",
} as const;
