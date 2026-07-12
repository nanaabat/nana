"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { isAccountPath } from "@/lib/workspace/nav";

type SubItem = {
  href: string;
  label: string;
  isActive?: (pathname: string) => boolean;
};

type PrimaryItem = {
  href: string;
  label: string;
  icon: string;
  match: string;
  subs?: SubItem[];
};

const PRIMARY: PrimaryItem[] = [
  {
    href: "/studio",
    label: "Chronicle",
    icon: "time",
    match: "studio",
    subs: [
      {
        href: "/studio",
        label: "Time machine",
        isActive: (p) => p === "/studio" || p.startsWith("/studio/"),
      },
      {
        href: "/projects/new",
        label: "Link vault",
        isActive: (p) => p === "/projects/new",
      },
    ],
  },
  {
    href: "/projects",
    label: "Vault",
    icon: "vaults",
    match: "projects",
    subs: [
      {
        href: "/projects",
        label: "All vaults",
        isActive: (p) =>
          p === "/projects" || (p.startsWith("/projects/") && p !== "/projects/new"),
      },
      {
        href: "/projects/new",
        label: "Link vault",
        isActive: (p) => p === "/projects/new",
      },
    ],
  },
  {
    href: "/dashboard",
    label: "Portfolio",
    icon: "portfolio",
    match: "dashboard",
    subs: [
      {
        href: "/dashboard",
        label: "Feed",
        isActive: (p) => p === "/dashboard" || p.startsWith("/dashboard/"),
      },
    ],
  },
  {
    href: "/echo",
    label: "Models",
    icon: "models",
    match: "echo",
    subs: [
      {
        href: "/echo",
        label: "Echo",
        isActive: (p) => p === "/echo" || p.startsWith("/echo/"),
      },
      { href: "/product/orwrd", label: "Orwrd" },
      { href: "/product/inum", label: "Inum" },
      { href: "/product/mist", label: "Mist" },
      {
        href: "/connect/rhino",
        label: "Rhino",
        isActive: (p) => p === "/connect/rhino",
      },
      {
        href: "/get-ooo",
        label: "OOO",
        isActive: (p) => p === "/get-ooo",
      },
    ],
  },
  { href: "/activity", label: "Dashboard", icon: "dash", match: "dash" },
];

function RailIcon({ name }: { name: string }) {
  const common = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true as const };
  switch (name) {
    case "time":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.2" />
          <path d="M8 5v3.2L10.2 10" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case "vaults":
      return (
        <svg {...common}>
          <path d="M3 5h10v8H3z" stroke="currentColor" strokeWidth="1.2" />
          <path d="M6 5V3.5A1.5 1.5 0 0 1 7.5 2h1A1.5 1.5 0 0 1 10 3.5V5" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case "portfolio":
      return (
        <svg {...common}>
          <rect x="2" y="3" width="12" height="10" rx="1" stroke="currentColor" strokeWidth="1.2" />
          <path d="M2 6.5h12" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case "models":
      return (
        <svg {...common}>
          <path
            d="M8 2.5 13 5.5v5L8 13.5 3 10.5v-5L8 2.5Z"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M8 2.5v11M3 5.5l5 3 5-3" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case "dash":
      return (
        <svg {...common}>
          <path
            d="M2.5 6.5 8 2.5l5.5 4V13a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V6.5Z"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "beta":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.2" />
          <path d="M5.5 8h5M8 5.5v5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case "analytics":
      return (
        <svg {...common}>
          <path d="M2 12V8M6 12V5M10 12V9M14 12V3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    default:
      return null;
  }
}

function isPrimaryActive(pathname: string, match: string): boolean {
  if (match === "studio") {
    return pathname === "/studio" || pathname.startsWith("/studio/");
  }
  if (match === "projects") {
    return pathname === "/projects" || pathname.startsWith("/projects/");
  }
  if (match === "dashboard") {
    return pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  }
  if (match === "dash") return isAccountPath(pathname);
  if (match === "echo") {
    return (
      pathname === "/echo" ||
      pathname.startsWith("/echo/") ||
      pathname === "/connect/rhino" ||
      pathname === "/get-ooo"
    );
  }
  return false;
}

function subActive(pathname: string, item: SubItem): boolean {
  if (item.isActive) return item.isActive(pathname);
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function initialFor(name: string, email: string): string {
  const source = (name || email || "E").trim();
  return source.charAt(0).toUpperCase() || "E";
}

type WorkspaceRailProps = {
  userName: string;
  userEmail: string;
  planLabel: string;
  appVersion: string;
  isAdmin?: boolean;
  isBetaEngineer?: boolean;
};

/**
 * Main product rail. Chronicle / Vault / Portfolio / Models stay here with nested options.
 * Dashboard / Admin / Lounge leave this rail into their own folders (Back to Chronicle).
 */
export function WorkspaceRail({
  userName,
  userEmail,
  planLabel,
  appVersion,
  isAdmin = false,
  isBetaEngineer = false,
}: WorkspaceRailProps) {
  const pathname = usePathname() ?? "/studio";
  const accountActive = isAccountPath(pathname);
  const displayName = userName || userEmail;
  const initial = initialFor(userName, userEmail);

  return (
    <aside className="esi-workspace__rail" aria-label="Workspace">
      <EsiHomeLink className="esi-workspace__rail-brand">
        <EsiLogo markOnly markSize={26} />
      </EsiHomeLink>

      <nav className="esi-workspace__rail-nav" aria-label="Primary">
        {PRIMARY.map((item) => {
          const active = isPrimaryActive(pathname, item.match);
          const showSubs = Boolean(item.subs?.length && active);
          return (
            <div key={item.href} className="esi-workspace__rail-block">
              <Link
                href={item.href}
                className={`esi-workspace__rail-link${active ? " is-active" : ""}`}
                aria-current={active && !showSubs ? "page" : undefined}
              >
                <span className="esi-workspace__rail-icon">
                  <RailIcon name={item.icon} />
                </span>
                <span>{item.label}</span>
              </Link>
              {showSubs ? (
                <div className="esi-workspace__rail-subs" role="group" aria-label={`${item.label} options`}>
                  {item.subs!.map((sub) => {
                    const subIsActive = subActive(pathname, sub);
                    return (
                      <Link
                        key={`${item.label}-${sub.href}-${sub.label}`}
                        href={sub.href}
                        className={`esi-workspace__rail-sub${subIsActive ? " is-active" : ""}`}
                        aria-current={subIsActive ? "page" : undefined}
                      >
                        {sub.label}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}

        {isBetaEngineer || isAdmin ? (
          <div className="esi-workspace__rail-divider" aria-hidden />
        ) : null}

        {isBetaEngineer ? (
          <Link
            href="/beta-lounge"
            className={`esi-workspace__rail-link${
              pathname.startsWith("/beta-lounge") ? " is-active" : ""
            }`}
            aria-current={pathname.startsWith("/beta-lounge") ? "page" : undefined}
          >
            <span className="esi-workspace__rail-icon">
              <RailIcon name="beta" />
            </span>
            <span>Lounge</span>
          </Link>
        ) : null}

        {isAdmin ? (
          <Link
            href="/admin"
            className={`esi-workspace__rail-link${
              pathname.startsWith("/admin") || pathname.startsWith("/team-chat") ? " is-active" : ""
            }`}
            aria-current={
              pathname.startsWith("/admin") || pathname.startsWith("/team-chat") ? "page" : undefined
            }
          >
            <span className="esi-workspace__rail-icon">
              <RailIcon name="analytics" />
            </span>
            <span>Admin</span>
          </Link>
        ) : null}
      </nav>

      <div className="esi-workspace__rail-footer">
        <Link
          href="/activity"
          className={`esi-workspace__rail-user-card${accountActive ? " is-active" : ""}`}
          aria-current={accountActive ? "page" : undefined}
        >
          <span className="esi-workspace__rail-avatar" aria-hidden>
            {initial}
          </span>
          <span className="esi-workspace__rail-user">
            <span className="esi-workspace__rail-user-name">{displayName}</span>
            <span className="esi-workspace__rail-user-meta">
              <span>v{appVersion}</span>
              <span aria-hidden>·</span>
              <span>{planLabel}</span>
              {isAdmin ? (
                <>
                  <span aria-hidden>·</span>
                  <span className="esi-workspace__rail-admin">Admin</span>
                </>
              ) : null}
            </span>
          </span>
        </Link>
        <div className="esi-workspace__rail-meta">
          <SignOutButton />
        </div>
      </div>
    </aside>
  );
}
