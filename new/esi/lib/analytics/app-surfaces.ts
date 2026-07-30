/** Maps pathname → analytics surface + optional feature label. */
export type AppSurface =
  | "landing"
  | "pricing"
  | "dashboard"
  | "studio"
  | "vaults"
  | "vault"
  | "pulse"
  | "billing"
  | "settings"
  | "admin"
  | "changelog"
  | "team_blog"
  | "join"
  | "auth"
  | "checkout"
  | "beta_lounge"
  | "beta"
  | "echo"
  | "inum"
  | "orwrd"
  | "mist"
  | "waitlist"
  | "download"
  | "docs"
  | "other";

export type SurfaceMatch = {
  surface: AppSurface;
  feature?: string;
};

export function surfaceForPath(pathname: string): SurfaceMatch {
  const path = pathname.split("?")[0]?.split("#")[0] ?? "/";
  const normalized = path.endsWith("/") && path.length > 1 ? path.slice(0, -1) : path;

  if (normalized === "/" || normalized === "") return { surface: "landing" };
  if (normalized === "/pricing") return { surface: "pricing" };
  if (normalized === "/workspace" || normalized.startsWith("/workspace/")) {
    return { surface: "dashboard", feature: "workspace_home" };
  }
  if (normalized === "/dashboard") return { surface: "dashboard", feature: "portfolio" };
  if (normalized === "/studio") return { surface: "studio", feature: "time_machine" };
  if (normalized === "/projects") return { surface: "vaults", feature: "vault_list" };
  if (normalized.startsWith("/projects/")) return { surface: "vault", feature: "vault_timeline" };
  if (normalized === "/activity") return { surface: "pulse", feature: "activity_heatmap" };
  if (normalized === "/billing" || normalized === "/account/plan") {
    return { surface: "billing", feature: "plan" };
  }
  if (normalized === "/settings" || normalized.startsWith("/account")) {
    return { surface: "settings" };
  }
  if (normalized === "/admin") return { surface: "admin" };
  if (normalized === "/team-chat") return { surface: "admin", feature: "team_chat" };
  if (normalized === "/changelog") return { surface: "changelog" };
  if (normalized.startsWith("/changelog/")) return { surface: "changelog", feature: "article" };
  if (normalized === "/time-travel") return { surface: "team_blog" };
  if (normalized.startsWith("/time-travel/")) return { surface: "team_blog", feature: "article" };
  if (normalized === "/join" || normalized === "/careers" || normalized.startsWith("/careers/"))
    return { surface: "join" };
  if (normalized === "/contact-sales") return { surface: "other", feature: "contact_sales" };
  if (normalized === "/enterprise") return { surface: "other", feature: "enterprise" };
  if (normalized === "/login" || normalized === "/signup" || normalized === "/begin") return { surface: "auth" };
  if (normalized === "/checkout") return { surface: "checkout" };
  if (normalized === "/beta-lounge") return { surface: "beta_lounge", feature: "community" };
  if (normalized === "/beta") return { surface: "beta" };
  if (normalized === "/echo" || normalized.startsWith("/echo/")) {
    return { surface: "echo", feature: "workspace" };
  }
  if (normalized === "/product/echo") return { surface: "echo", feature: "product_page" };
  if (normalized === "/product/inum" || normalized === "/product/tinum") {
    return { surface: "inum", feature: "product_page" };
  }
  if (normalized === "/product/orwrd" || normalized === "/product/orward") {
    return { surface: "orwrd", feature: "product_page" };
  }
  if (normalized === "/product/mist") return { surface: "mist", feature: "product_page" };
  if (normalized === "/report" || normalized.startsWith("/report/")) {
    return { surface: "beta", feature: "issue_care" };
  }
  if (normalized.startsWith("/waitlist")) return { surface: "waitlist" };
  if (normalized.startsWith("/download")) return { surface: "download" };
  if (normalized.startsWith("/docs")) return { surface: "docs" };

  return { surface: "other", feature: normalized.slice(1, 48) || undefined };
}

export const APP_SURFACE_LABELS: Record<AppSurface, string> = {
  landing: "Landing",
  pricing: "Pricing",
  dashboard: "Dashboard",
  studio: "Time machine",
  vaults: "Vaults",
  vault: "Vault detail",
  pulse: "Pulse",
  billing: "Billing",
  settings: "Settings",
  admin: "Admin",
  changelog: "Changelog",
  team_blog: "Team blog",
  join: "Join",
  auth: "Sign in",
  checkout: "Checkout",
  beta_lounge: "Beta lounge",
  beta: "Beta program",
  echo: "Echo",
  inum: "Inum",
  orwrd: "Orwrd",
  mist: "Mist",
  waitlist: "Waitlist",
  download: "Download",
  docs: "Docs",
  other: "Other",
};
