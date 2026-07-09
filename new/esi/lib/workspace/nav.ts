/**
 * Signed-in workspace navigation — single source of truth for rail + section tabs.
 */

export type WorkspaceChromeMode = "standard" | "work" | "account" | "nested";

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
  return (
    pathname.startsWith("/account") ||
    pathname === "/settings" ||
    pathname === "/billing"
  );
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
      eyebrow: "Work",
      title: "Chronicle",
      chromeMode: "work",
      primaryAction: { label: "Link vault", href: "/projects/new" },
    };
  }
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    return {
      eyebrow: "Work",
      title: "Portfolio",
      chromeMode: "work",
    };
  }
  if (
    pathname === "/echo" ||
    pathname.startsWith("/echo/") ||
    pathname === "/connect/rhino" ||
    pathname === "/get-ooo"
  ) {
    return {
      eyebrow: "Work",
      title: "Echo",
      chromeMode: "work",
      primaryAction: { label: "Open Chronicle", href: "/studio" },
    };
  }
  if (pathname === "/projects" || pathname === "/projects/new") {
    return {
      eyebrow: "Vaults",
      title: pathname === "/projects/new" ? "Link vault" : "All vaults",
      chromeMode: "standard",
      primaryAction:
        pathname === "/projects"
          ? { label: "Link vault", href: "/projects/new" }
          : undefined,
    };
  }
  if (pathname.startsWith("/projects/")) {
    return { eyebrow: "Vaults", title: "Vault", chromeMode: "standard" };
  }
  if (pathname === "/activity" || pathname.startsWith("/activity/")) {
    return { eyebrow: "Rhythm", title: "Pulse", chromeMode: "standard" };
  }
  if (pathname === "/account/plan" || pathname === "/billing") {
    return { eyebrow: "Account", title: "Plan", chromeMode: "account" };
  }
  if (pathname === "/account/desktop") {
    return { eyebrow: "Account", title: "Desktop", chromeMode: "account" };
  }
  if (
    pathname === "/account" ||
    pathname === "/account/profile" ||
    pathname === "/settings"
  ) {
    return { eyebrow: "Account", title: "Profile", chromeMode: "account" };
  }
  return { title: "Esi", chromeMode: "standard" };
}
