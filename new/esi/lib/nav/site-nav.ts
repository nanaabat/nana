/** Top-level marketing nav: Product dropdown + Enterprise + Pricing, Resources, Contact sales, Download. */

export type SiteNavLink = {
  label: string;
  href: string;
};

/** Product line: names + blurbs shown in the Product hover menu. */
export type ProductNavLink = SiteNavLink & {
  blurb: string;
};

export const productNavLinks: readonly ProductNavLink[] = [
  {
    label: "ECHO",
    href: "/product/echo",
    blurb: "Past → present. Meaningful saves become moments.",
  },
  {
    label: "ORWRD",
    href: "/product/orwrd",
    blurb: "Present → future. Complete the next build, with suggestions.",
  },
  {
    label: "INUM",
    href: "/product/inum",
    blurb: "CAD multiverse, without manual export and re-open.",
  },
  {
    label: "MIST",
    href: "/product/mist",
    blurb: "Collaboration on the same file, live on one vault.",
  },
] as const;

/** Shown immediately after Product in the title bar. */
export const ENTERPRISE_NAV_HREF = "/enterprise";

export const primaryNavLinks: readonly SiteNavLink[] = [
  { label: "Enterprise", href: ENTERPRISE_NAV_HREF },
  { label: "Pricing", href: "/pricing" },
  { label: "Resources", href: "/docs" },
] as const;

export const CONTACT_SALES_HREF = "/contact-sales";
/** Public ESI Desk download page: header Download navigates here. */
export const ESI_DESK_DOWNLOAD_HREF = "/download/desktop";
/** Direct Windows installer file (used by the download page CTA / auto-start). */
export const ESI_DESK_INSTALLER_HREF = "/api/desktop/download/windows";
/** Optional GOS CLI setup page. */
export const GOS_CLI_SETUP_HREF = "/gos/setup";
/** @deprecated Use GOS_CLI_SETUP_HREF */
export const GOS_CLI_DOWNLOAD_HREF = "/gos/setup";
