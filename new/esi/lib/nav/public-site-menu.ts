import { CONTACT_SALES_HREF } from "@/lib/nav/site-nav";
import {
  DOUD_CONNECT_HANDLE,
  DOUD_II1_CONNECT_PROFILE_PATH,
  doudVaultConnectProfileHref,
} from "@/lib/nav/marketing-connect-href";
import { DOUDING_LABEL, DOUDS_LABEL } from "@/lib/doud/doud-surface-nav";
import {
  ESI_DOUD_IT_HREF,
  ESI_II1_WEB_URL,
  ESI_INSTAGRAM_HREF,
  ESI_VAULT_WEB_URL,
  ESI_X_HREF,
} from "@/lib/config/public-hosts";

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

/** ESI menu products. Doud opens wedoudin.com. Sneak peek stays on the Doud menu. */
export const ESI_PRODUCT_NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Doud", href: ESI_DOUD_IT_HREF },
  { label: "OOO", href: "/ooo" },
] as const;

/** ESI menu socials. Instagram and X are esixvv. II.I and Vault are the esi profile. */
export const ESI_CONNECT_NAV_LINKS = [
  { id: "instagram", label: "Instagram", href: ESI_INSTAGRAM_HREF, handle: "esixvv" },
  { id: "x", label: "X", href: ESI_X_HREF, handle: "esixvv" },
  { id: "iii", label: "II.I", href: `${ESI_II1_WEB_URL}/u/esi` },
  { id: "vault", label: "Vault", href: `${ESI_VAULT_WEB_URL}/u/esi` },
  { id: "contact", label: "Contact", href: CONTACT_SALES_HREF },
  { id: "sign-in", label: "Sign in", href: "/login" },
] as const;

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
