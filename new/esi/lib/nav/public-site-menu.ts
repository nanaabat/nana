import { CONTACT_SALES_HREF } from "@/lib/nav/site-nav";
import { marketingSignupHref } from "@/lib/nav/marketing-signup";
import { DOUD_TRAVEL_PATH } from "@/lib/doud/doud-surface-nav";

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

/** Bottom Connect block in the marketing menu. */
export const PUBLIC_CONNECT_NAV_LINKS = [
  { label: "Instagram", href: DOUD_INSTAGRAM_HREF, external: true },
  { label: "X", href: DOUD_X_HREF, external: true },
  {
    label: "Doud on II.I",
    href: DOUD_TRAVEL_PATH,
    external: false,
  },
  {
    label: "Vault",
    href: marketingSignupHref("/vault"),
    external: false,
  },
  { label: "Contact", href: CONTACT_SALES_HREF, external: false },
  { label: "Sign in", href: "/login", external: false },
] as const;
