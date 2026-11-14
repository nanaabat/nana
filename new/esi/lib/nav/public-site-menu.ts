import { CONTACT_SALES_HREF } from "@/lib/nav/site-nav";
import {
  DOUD_CONNECT_HANDLE,
  DOUD_II1_CONNECT_PROFILE_PATH,
  doudVaultConnectProfileHref,
} from "@/lib/nav/marketing-connect-href";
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

/** Visible II.I / Vault username on esixvv.com. */
export const ESI_CONNECT_HANDLE = "esi";

export type MarketingConnectGlyph = "instagram" | "x" | "douding" | "douds";

export type MarketingConnectNavLink = {
  id: "instagram" | "x" | "iii" | "vault" | "contact" | "sign-in";
  label: string;
  href: string;
  /**
   * Visible Connect row. Instagram and X keep the @handle.
   * II.I shows the bare username. Vault shows @username.
   */
  display?: string;
  glyph?: MarketingConnectGlyph;
};

/** ESI menu socials. Instagram and X are @esixvv. II.I is esi. Vault is @esi. */
export const ESI_CONNECT_NAV_LINKS: readonly MarketingConnectNavLink[] = [
  {
    id: "instagram",
    label: "Instagram",
    href: ESI_INSTAGRAM_HREF,
    display: "@esixvv",
    glyph: "instagram",
  },
  { id: "x", label: "X", href: ESI_X_HREF, display: "@esixvv", glyph: "x" },
  {
    id: "iii",
    label: "II.I",
    href: `${ESI_II1_WEB_URL}/u/${ESI_CONNECT_HANDLE}`,
    display: ESI_CONNECT_HANDLE,
    glyph: "douding",
  },
  {
    id: "vault",
    label: "Vault",
    href: `${ESI_VAULT_WEB_URL}/u/${ESI_CONNECT_HANDLE}`,
    display: `@${ESI_CONNECT_HANDLE}`,
    glyph: "douds",
  },
  { id: "contact", label: "Contact", href: CONTACT_SALES_HREF },
  { id: "sign-in", label: "Sign in", href: "/login" },
];

/** Doud menu socials. Instagram and X are @wedoudin. II.I is doud. Vault is @doud. */
export const PUBLIC_CONNECT_NAV_LINKS: readonly MarketingConnectNavLink[] = [
  {
    id: "instagram",
    label: "Instagram",
    href: DOUD_INSTAGRAM_HREF,
    display: "@wedoudin",
    glyph: "instagram",
  },
  { id: "x", label: "X", href: DOUD_X_HREF, display: "@wedoudin", glyph: "x" },
  {
    id: "iii",
    label: "II.I",
    href: `${ESI_II1_WEB_URL}/u/${DOUD_CONNECT_HANDLE}`,
    display: DOUD_CONNECT_HANDLE,
    glyph: "douding",
  },
  {
    id: "vault",
    label: "Vault",
    href: doudVaultConnectProfileHref(),
    display: `@${DOUD_CONNECT_HANDLE}`,
    glyph: "douds",
  },
  { id: "contact", label: "Contact", href: CONTACT_SALES_HREF },
  { id: "sign-in", label: "Sign in", href: "/login" },
];

/** Public Doud profile paths. The menu uses the absolute II.I and Vault URLs above. */
export const DOUD_II1_CONNECT_PROFILE_HREF = DOUD_II1_CONNECT_PROFILE_PATH;
export const DOUD_VAULT_CONNECT_PROFILE_HREF = doudVaultConnectProfileHref();
