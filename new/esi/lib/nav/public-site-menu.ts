import { CONTACT_SALES_HREF } from "@/lib/nav/site-nav";
import {
  DOUD_CONNECT_HANDLE,
  DOUD_II1_CONNECT_PROFILE_PATH,
  doudVaultConnectProfileHref,
} from "@/lib/nav/marketing-connect-href";
import { DOUDING_LABEL, DOUDS_LABEL } from "@/lib/doud/doud-surface-nav";

export const SNEAK_PEEK_PATH = "/sneak-peek";
export const DOUDT_CLICK_PATH = "/doudt-click";
export const BECOMING_DOUD_PATH = "/becoming-doud";

/** Primary Product column in the marketing menu (mobile sheet + desktop). */
export const PUBLIC_PRODUCT_NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Sneak Peek", href: SNEAK_PEEK_PATH },
  { label: "Doud't Click", href: DOUDT_CLICK_PATH },
  { label: "Becoming Doud", href: BECOMING_DOUD_PATH },
] as const;

export const DOUD_INSTAGRAM_HREF = "https://instagram.com/wedoudin";
export const DOUD_X_HREF = "https://x.com/wedoudin";

export type PublicConnectLinkId =
  | "instagram"
  | "x"
  | "douding"
  | "douds"
  | "contact"
  | "sign-in";

type PublicConnectNavLinkBase = {
  id: PublicConnectLinkId;
  /** Visible @handle in the Connect row (Instagram/X use @wedoudin). */
  handle?: string;
  /** Screen-reader label when the row shows a @handle instead of the product name. */
  ariaLabel?: string;
};

export type PublicConnectNavLink =
  | (PublicConnectNavLinkBase & {
      id: "instagram" | "x";
      label: string;
      href: string;
      external: true;
      handle: string;
    })
  | (PublicConnectNavLinkBase & {
      id: "douding" | "douds";
      label: string;
      external: false;
      handle: typeof DOUD_CONNECT_HANDLE;
      ariaLabel: string;
    })
  | (PublicConnectNavLinkBase & {
      id: "contact" | "sign-in";
      label: string;
      href: string;
      external: false;
    });

/** Bottom Connect block in the marketing menu. Profile hrefs for Douding/Douds are resolved in the header. */
export const PUBLIC_CONNECT_NAV_LINKS: readonly PublicConnectNavLink[] = [
  {
    id: "instagram",
    label: "Instagram",
    href: DOUD_INSTAGRAM_HREF,
    external: true,
    handle: "wedoudin",
  },
  {
    id: "x",
    label: "X",
    href: DOUD_X_HREF,
    external: true,
    handle: "wedoudin",
  },
  {
    id: "douding",
    label: DOUDING_LABEL,
    external: false,
    handle: DOUD_CONNECT_HANDLE,
    ariaLabel: `${DOUDING_LABEL} @${DOUD_CONNECT_HANDLE}`,
  },
  {
    id: "douds",
    label: DOUDS_LABEL,
    external: false,
    handle: DOUD_CONNECT_HANDLE,
    ariaLabel: `${DOUDS_LABEL} @${DOUD_CONNECT_HANDLE}`,
  },
  { id: "contact", label: "Contact", href: CONTACT_SALES_HREF, external: false },
  { id: "sign-in", label: "Sign in", href: "/login", external: false },
];

/** Signed-in profile destinations (guests use marketingConnectProfileHref in the header). */
export const DOUD_II1_CONNECT_PROFILE_HREF = DOUD_II1_CONNECT_PROFILE_PATH;
export const DOUD_VAULT_CONNECT_PROFILE_HREF = doudVaultConnectProfileHref();
