/**
 * Signed-in workspace navigation — single source of truth for rail + section tabs.
 */

export type WorkspaceChromeMode =
  | "standard"
  | "work"
  | "account"
  | "dashboard"
  | "admin"
  | "lounge"
  | "nested"
  | "chronicle"
  | "vault"
  | "portfolio"
  | "models"
  | "dood"
  | "desk"
  | "beta";

export type WorkspacePageMeta = {
  eyebrow?: string;
  title: string;
  chromeMode: WorkspaceChromeMode;
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
  /** Vault detail: Cursor editor in the canvas. Folder rail keeps project name + Moments/Seals. */
  vaultDetail?: boolean;
};

export const WORK_TABS = [
  { href: "/studio", label: "Chronicle" },
  { href: "/dashboard", label: "II.I" },
  { href: "/echo", label: "Models" },
] as const;

export const ACCOUNT_TABS = [
  { href: "/account/profile", label: "Profile" },
  { href: "/account/plan", label: "Billing & Invoices" },
  { href: "/account/desktop", label: "Desktop" },
] as const;

export type DashboardNavId =
  | "overview"
  | "settings"
  | "plan"
  | "desktop"
  | "billing"
  | "usage"
  | "spending"
  | "api"
  | "plugins"
  | "integrations"
  | "members";

/** Paths that use the Cursor-style Dashboard sidebar. */
export function isDashboardPath(pathname: string): boolean {
  return (
    pathname === "/activity" ||
    pathname.startsWith("/activity/") ||
    pathname.startsWith("/account") ||
    pathname === "/settings" ||
    pathname === "/billing"
  );
}

export function isAdminFolderPath(pathname: string): boolean {
  return pathname.startsWith("/admin") || pathname.startsWith("/team-chat");
}

export function isLoungeFolderPath(pathname: string): boolean {
  return pathname.startsWith("/beta-lounge");
}

export function isChronicleFolderPath(pathname: string): boolean {
  return pathname === "/studio" || pathname.startsWith("/studio/");
}

export function isVaultFolderPath(pathname: string): boolean {
  return pathname === "/projects" || pathname.startsWith("/projects/");
}

const VAULT_DETAIL_RESERVED = new Set(["new", "install"]);

/** `/projects/{id}` only. List and New vault stay folder pages, not a vault desk. */
export function vaultDetailIdFromPath(pathname: string): string | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length !== 2 || parts[0] !== "projects") return null;
  const id = parts[1];
  if (!id || VAULT_DETAIL_RESERVED.has(id)) return null;
  return id;
}

export function isAllVaultsNavActive(pathname: string): boolean {
  return pathname === "/projects" || pathname === "/projects/";
}

export function isNewVaultNavActive(pathname: string): boolean {
  return pathname === "/projects/new" || pathname === "/projects/new/";
}

export function isPortfolioFolderPath(pathname: string): boolean {
  return (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/portfolio" ||
    pathname.startsWith("/portfolio/")
  );
}

/** Douds Lounge lives inside Doud Campus, on the same dashboard rail. */
export const DOUDS_LOUNGE_PATH = "/doudcampus/lounge";

export function isDoudsLoungePath(pathname: string): boolean {
  return pathname === DOUDS_LOUNGE_PATH || pathname.startsWith(`${DOUDS_LOUNGE_PATH}/`);
}

export function isDoudCampusPath(pathname: string): boolean {
  return pathname === "/doudcampus" || pathname.startsWith("/doudcampus/");
}

export function isDoodFolderPath(pathname: string): boolean {
  return pathname === "/dood" || pathname.startsWith("/dood/") || isDoudCampusPath(pathname);
}

export function isDeskFolderPath(pathname: string): boolean {
  return pathname === "/desk" || pathname.startsWith("/desk/");
}

export function isModelsFolderPath(pathname: string): boolean {
  return (
    pathname === "/echo" ||
    pathname.startsWith("/echo/") ||
    pathname === "/models" ||
    pathname.startsWith("/models/") ||
    pathname === "/connect/rhino" ||
    pathname === "/get-ooo"
  );
}

/** Any path that replaces the flat main rail with a folder of options. */
export function isFolderPath(pathname: string): boolean {
  return (
    isDashboardPath(pathname) ||
    isAdminFolderPath(pathname) ||
    isLoungeFolderPath(pathname) ||
    isChronicleFolderPath(pathname) ||
    isVaultFolderPath(pathname) ||
    isPortfolioFolderPath(pathname) ||
    isModelsFolderPath(pathname) ||
    isDoodFolderPath(pathname) ||
    isDeskFolderPath(pathname)
  );
}

export function dashboardNavActive(pathname: string, id: DashboardNavId): boolean {
  if (id === "overview") {
    return pathname === "/activity" || pathname.startsWith("/activity/");
  }
  if (id === "settings") {
    return (
      pathname === "/account" ||
      pathname === "/account/profile" ||
      pathname === "/settings"
    );
  }
  if (id === "plan") {
    return pathname === "/account/plan";
  }
  if (id === "desktop") {
    return pathname === "/account/desktop";
  }
  if (id === "billing") {
    return pathname === "/billing";
  }
  if (id === "usage") {
    return pathname === "/account/usage" || pathname.startsWith("/account/usage/");
  }
  if (id === "spending") {
    return pathname === "/account/spending" || pathname.startsWith("/account/spending/");
  }
  if (id === "api") {
    return pathname === "/account/api" || pathname.startsWith("/account/api/");
  }
  if (id === "plugins") {
    return pathname === "/account/plugins" || pathname.startsWith("/account/plugins/");
  }
  if (id === "integrations") {
    return (
      pathname === "/account/integrations" || pathname.startsWith("/account/integrations/")
    );
  }
  if (id === "members") {
    return pathname === "/account/members" || pathname.startsWith("/account/members/");
  }
  return false;
}

export function isWorkPath(pathname: string): boolean {
  return (
    isChronicleFolderPath(pathname) ||
    isPortfolioFolderPath(pathname) ||
    isModelsFolderPath(pathname) ||
    isDoodFolderPath(pathname) ||
    isDeskFolderPath(pathname)
  );
}

export function isAccountPath(pathname: string): boolean {
  return isDashboardPath(pathname);
}

export function isNestedPath(pathname: string): boolean {
  return isAdminFolderPath(pathname) || isLoungeFolderPath(pathname);
}

export function workTabActive(pathname: string, href: string): boolean {
  if (href === "/studio") return isChronicleFolderPath(pathname);
  if (href === "/dashboard") return isPortfolioFolderPath(pathname);
  if (href === "/echo") return isModelsFolderPath(pathname);
  return pathname === href;
}

export function accountTabActive(pathname: string, href: string): boolean {
  if (href === "/account/profile") {
    return (
      pathname === "/account" ||
      pathname === "/account/profile" ||
      pathname === "/settings"
    );
  }
  if (href === "/account/plan") {
    return pathname === "/account/plan" || pathname === "/billing";
  }
  if (href === "/account/desktop") {
    return pathname === "/account/desktop";
  }
  return pathname === href;
}

function adminTitleForPath(pathname: string): string {
  if (pathname.startsWith("/team-chat")) return "Team Line";
  if (pathname === "/admin" || pathname === "/admin/") return "Admin OS";
  if (pathname.startsWith("/admin/application")) return "Applications";
  if (pathname.startsWith("/admin/waitlist")) return "Pricing waitlist";
  if (pathname.startsWith("/admin/ops")) return "Operations";
  if (pathname.startsWith("/admin/finance")) return "Finance";
  if (pathname.startsWith("/admin/people")) return "People";
  if (pathname.startsWith("/admin/hr")) return "HR";
  if (pathname.startsWith("/admin/testers")) return "Testers";
  if (pathname.startsWith("/admin/beta")) return "Beta hub";
  if (pathname.startsWith("/admin/performance")) return "Performance";
  if (pathname.startsWith("/admin/issues")) return "Issues";
  if (pathname.startsWith("/admin/growth")) return "Growth";
  if (pathname.startsWith("/admin/legal")) return "Legal";
  if (pathname.startsWith("/admin/landing")) return "Landing";
  if (pathname.startsWith("/admin/products")) return "Products";
  if (pathname.startsWith("/admin/rd")) return "R&D";
  if (pathname.startsWith("/admin/ai")) return "AI data";
  if (pathname.startsWith("/admin/access")) return "Access";
  if (pathname.startsWith("/admin/studio")) return "Studio";
  if (pathname.startsWith("/admin/c/")) return "Custom console";
  return "Admin";
}

export function metaForWorkspacePath(pathname: string): WorkspacePageMeta {
  if (pathname === "/workspace" || pathname.startsWith("/workspace/")) {
    return { title: "Workspace", chromeMode: "standard" };
  }
  if (pathname === "/beta-hub" || pathname.startsWith("/beta-hub/")) {
    // Keep main rail; center like Echo / Desktop. (/beta is the public join page.)
    return { title: "Beta", chromeMode: "beta" };
  }
  if (isLoungeFolderPath(pathname)) {
    return { title: "Lounge", chromeMode: "lounge" };
  }
  if (isAdminFolderPath(pathname)) {
    return { title: adminTitleForPath(pathname), chromeMode: "admin" };
  }
  if (isChronicleFolderPath(pathname)) {
    return {
      title: "Chronicle",
      chromeMode: "chronicle",
    };
  }
  if (pathname.startsWith("/portfolio/")) {
    if (pathname.startsWith("/portfolio/profile")) {
      return { title: "Profile", chromeMode: "portfolio" };
    }
    if (pathname.startsWith("/portfolio/post")) {
      return { title: "Post", chromeMode: "portfolio" };
    }
    if (pathname.startsWith("/portfolio/search")) {
      return { title: "Search", chromeMode: "portfolio" };
    }
    if (pathname.startsWith("/portfolio/discover")) {
      return { title: "Chronicle", chromeMode: "portfolio" };
    }
    if (pathname.startsWith("/portfolio/activity")) {
      return { title: "Activity", chromeMode: "portfolio" };
    }
    if (pathname.startsWith("/portfolio/design")) {
      return { title: "Design profile", chromeMode: "portfolio" };
    }
    return { title: "II.I", chromeMode: "portfolio" };
  }
  if (isPortfolioFolderPath(pathname)) {
    return { title: "Feed", chromeMode: "portfolio" };
  }
  if (isDoodFolderPath(pathname)) {
    if (isDoudsLoungePath(pathname)) return { title: "Douds Lounge", chromeMode: "dood" };
    if (isDoudCampusPath(pathname)) return { title: "Doud Campus", chromeMode: "dood" };
    return { title: "Doud", chromeMode: "dood" };
  }
  if (isDeskFolderPath(pathname)) {
    return { title: "Desk", chromeMode: "desk" };
  }
  if (isModelsFolderPath(pathname)) {
    if (pathname === "/connect/rhino") return { title: "Rhino", chromeMode: "models" };
    if (pathname.startsWith("/models/orwrd")) return { title: "Orwrd", chromeMode: "models" };
    if (pathname.startsWith("/models/mist")) return { title: "Mist", chromeMode: "models" };
    if (pathname.startsWith("/models/inum")) return { title: "Inum", chromeMode: "models" };
    return {
      title: "Echo",
      chromeMode: "models",
    };
  }
  if (pathname === "/projects/new") {
    return { title: "New vault", chromeMode: "vault" };
  }
  if (pathname === "/projects") {
    return {
      title: "Vault",
      chromeMode: "vault",
      primaryAction: { label: "New vault", href: "/projects/new" },
    };
  }
  if (pathname.startsWith("/projects/")) {
    return { title: "Vault", chromeMode: "vault", vaultDetail: true };
  }
  if (pathname === "/activity" || pathname.startsWith("/activity/")) {
    return { title: "Overview", chromeMode: "dashboard" };
  }
  if (pathname === "/account/usage" || pathname.startsWith("/account/usage/")) {
    return { title: "Usage", chromeMode: "dashboard" };
  }
  if (pathname === "/account/spending" || pathname.startsWith("/account/spending/")) {
    return { title: "Spending", chromeMode: "dashboard" };
  }
  if (pathname === "/account/api" || pathname.startsWith("/account/api/")) {
    return { title: "API", chromeMode: "dashboard" };
  }
  if (pathname === "/account/plugins" || pathname.startsWith("/account/plugins/")) {
    return { title: "Plugins", chromeMode: "dashboard" };
  }
  if (pathname === "/account/integrations" || pathname.startsWith("/account/integrations/")) {
    return { title: "Integrations", chromeMode: "dashboard" };
  }
  if (pathname === "/account/members" || pathname.startsWith("/account/members/")) {
    return { title: "Members", chromeMode: "dashboard" };
  }
  if (pathname === "/account/plan" || pathname.startsWith("/account/plan/")) {
    return { title: "Billing & Invoices", chromeMode: "dashboard" };
  }
  if (pathname === "/billing") {
    return { title: "Billing & Invoices", chromeMode: "dashboard" };
  }
  if (pathname === "/account/desktop") {
    return { title: "Desk", chromeMode: "dashboard" };
  }
  if (
    pathname === "/account" ||
    pathname === "/account/profile" ||
    pathname === "/settings"
  ) {
    return { title: "Settings", chromeMode: "dashboard" };
  }
  return { title: "Esi", chromeMode: "standard" };
}
