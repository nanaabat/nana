/** Top-level marketing nav — Product dropdown + Enterprise + Pricing, Resources, Contact sales, Download. */

export type SiteNavLink = {
  label: string;
  href: string;
};

/** Product line — names + blurbs shown in the Product hover menu. */
export type ProductNavLink = SiteNavLink & {
  blurb: string;
};

export const productNavLinks: readonly ProductNavLink[] = [
  {
    label: "ECHO",
    href: "/product/echo",
    blurb: "Past → present. Branch, merge, and keep every moment.",
  },
  {
    label: "ORWRD",
    href: "/product/orwrd",
    blurb: "Present → future. Complete the build for you — with suggestions.",
  },
  {
    label: "INUM",
    href: "/product/inum",
    blurb: "Multi-universe movement — across tools, without the handoff.",
  },
] as const;

/** Shown immediately after Product in the title bar. */
export const ENTERPRISE_NAV_HREF = "/enterprise";

export const primaryNavLinks: readonly SiteNavLink[] = [
  { label: "Enterprise", href: ENTERPRISE_NAV_HREF },
  { label: "Pricing", href: "/pricing" },
  { label: "Resources", href: "/docs" },
] as const;

export const CONTACT_SALES_HREF = ENTERPRISE_NAV_HREF;
/** Public download page (version + installer CTA). */
export const ESI_DESK_DOWNLOAD_HREF = "/download/desktop";
/** Direct Windows installer — header/auth Download starts the ESI Desk file. */
export const ESI_DESK_INSTALLER_HREF = "/api/desktop/download/windows";
