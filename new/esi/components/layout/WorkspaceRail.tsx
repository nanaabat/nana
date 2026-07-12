"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { isAccountPath } from "@/lib/workspace/nav";

const PRIMARY = [
  { href: "/studio", label: "Time Machine", icon: "time", match: "studio" },
  { href: "/projects", label: "Vault", icon: "vaults", match: "projects" },
  { href: "/dashboard", label: "Portfolio", icon: "portfolio", match: "dashboard" },
  { href: "/echo", label: "Models", icon: "models", match: "echo" },
  { href: "/activity", label: "Dashboard", icon: "dash", match: "dash" },
] as const;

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
          <path d="M2.5 6.5 8 2.5l5.5 4V13a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V6.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );
    case "account":
      return (
        <svg {...common}>
          <circle cx="8" cy="5.5" r="2.2" stroke="currentColor" strokeWidth="1.2" />
          <path d="M3 13c0-2.4 2.2-4 5-4s5 1.6 5 4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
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

function isActive(pathname: string, match: string): boolean {
  if (match === "studio") return pathname === "/studio" || pathname.startsWith("/studio/");
  if (match === "projects") return pathname === "/projects" || pathname.startsWith("/projects/");
  if (match === "dashboard") return pathname === "/dashboard" || pathname.startsWith("/dashboard/");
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
          const active = isActive(pathname, item.match);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`esi-workspace__rail-link${active ? " is-active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <span className="esi-workspace__rail-icon">
                <RailIcon name={item.icon} />
              </span>
              <span>{item.label}</span>
            </Link>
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
