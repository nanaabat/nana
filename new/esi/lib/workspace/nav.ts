/**
 * Signed-in workspace navigation — single source of truth for rail + section tabs.
 */

export type WorkspaceChromeMode = "standard" | "work" | "account" | "dashboard" | "nested";

export type WorkspacePageMeta = {
  eyebrow?: string;
  title: string;
  chromeMode: WorkspaceChromeMode;
  primaryAction?: { label: string; href: string };
  secondaryAction?: { label: string; href: string };
};

export const WORK_TABS = [
  { href: "/studio", label: "Chronicle" },
  { href: "/dashboard", label: "Portfolio" },
  { href: "/echo", label: "Echo" },
] as const;

export const ACCOUNT_TABS = [
  { href: "/account/profile", label: "Profile" },
  { href: "/account/plan", label: "Plan" },
  { href: "/account/desktop", label: "Desktop" },
] as const;

export type DashboardNavId = "overview" | "settings" | "plan" | "desktop" | "billing";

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
  return false;
}

export function isWorkPath(pathname: string): boolean {
  return (
    pathname === "/studio" ||
    pathname.startsWith("/studio/") ||
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    pathname === "/echo" ||
    pathname.startsWith("/echo/") ||
    pathname === "/connect/rhino" ||
    pathname === "/get-ooo"
  );
}

export function isAccountPath(pathname: string): boolean {
  return isDashboardPath(pathname);
}

export function isNestedPath(pathname: string): boolean {
  return (
    pathname.startsWith("/beta-lounge") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/team-chat")
  );
}

export function workTabActive(pathname: string, href: string): boolean {
  if (href === "/studio") return pathname === "/studio" || pathname.startsWith("/studio/");
  if (href === "/dashboard") return pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  if (href === "/echo") {
    return (
      pathname === "/echo" ||
      pathname.startsWith("/echo/") ||
      pathname === "/connect/rhino" ||
      pathname === "/get-ooo"
    );
  }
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

export function metaForWorkspacePath(pathname: string): WorkspacePageMeta {
  if (pathname.startsWith("/beta-lounge")) {
    return { title: "Beta lounge", chromeMode: "nested" };
  }
  if (pathname.startsWith("/admin") || pathname.startsWith("/team-chat")) {
    return { title: "Admin", chromeMode: "nested" };
  }
  if (pathname === "/studio" || pathname.startsWith("/studio/")) {
    return {
      title: "Time Machine",
      chromeMode: "standard",
      primaryAction: { label: "Link vault", href: "/projects/new" },
    };
  }
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    return {
      title: "Portfolio",
      chromeMode: "standard",
    };
  }
  if (
    pathname === "/echo" ||
    pathname.startsWith("/echo/") ||
    pathname === "/connect/rhino" ||
    pathname === "/get-ooo"
  ) {
    return {
      title: "Models",
      chromeMode: "standard",
      primaryAction: { label: "Open Time Machine", href: "/studio" },
    };
  }
  if (pathname === "/projects" || pathname === "/projects/new") {
    return {
      title: pathname === "/projects/new" ? "Link vault" : "Vault",
      chromeMode: "standard",
      primaryAction:
        pathname === "/projects"
          ? { label: "Link vault", href: "/projects/new" }
          : undefined,
    };
  }
  if (pathname.startsWith("/projects/")) {
    return { title: "Vault", chromeMode: "standard" };
  }
  if (pathname === "/activity" || pathname.startsWith("/activity/")) {
    return { title: "Overview", chromeMode: "dashboard" };
  }
  if (pathname === "/account/plan") {
    return { title: "Plan", chromeMode: "dashboard" };
  }
  if (pathname === "/billing") {
    return { title: "Billing", chromeMode: "dashboard" };
  }
  if (pathname === "/account/desktop") {
    return { title: "Desktop", chromeMode: "dashboard" };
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
