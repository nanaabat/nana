/** Top-level marketing nav — Product dropdown + Pricing, Resources, Contact sales, Download. */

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
    label: "TINUM",
    href: "/product/tinum",
    blurb: "Multi-universe movement — across tools, without the handoff.",
  },
  {
    label: "ENTERPRISE",
    href: "/enterprise",
    blurb: "Org-wide Chronicle — security, SSO, and dedicated support.",
  },
] as const;

export const ENTERPRISE_NAV_HREF = "/enterprise";

export const primaryNavLinks: readonly SiteNavLink[] = [
  { label: "Pricing", href: "/pricing" },
  { label: "Resources", href: "/docs" },
] as const;

export const CONTACT_SALES_HREF = ENTERPRISE_NAV_HREF;
export const ESI_DESK_DOWNLOAD_HREF = "/download/desktop";
