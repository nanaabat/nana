"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { EsiWordmark } from "@/components/brand/EsiWordmark";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { isAccountPath, isWorkPath } from "@/lib/workspace/nav";

const PRIMARY = [
  { href: "/studio", label: "Work", icon: "work", match: "work" },
  { href: "/projects", label: "Vaults", icon: "vaults", match: "projects" },
  { href: "/activity", label: "Pulse", icon: "pulse", match: "activity" },
  { href: "/account/profile", label: "Account", icon: "account", match: "account" },
] as const;

function RailIcon({ name }: { name: string }) {
  const common = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true as const };
  switch (name) {
    case "work":
      return (
        <svg {...common}>
          <path d="M2 8h12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="4" cy="8" r="1.5" fill="currentColor" />
          <circle cx="8" cy="8" r="2" fill="currentColor" />
          <circle cx="12" cy="8" r="1.5" fill="currentColor" />
        </svg>
      );
    case "vaults":
      return (
        <svg {...common}>
          <path d="M3 5h10v8H3z" stroke="currentColor" strokeWidth="1.2" />
          <path d="M6 5V3.5A1.5 1.5 0 0 1 7.5 2h1A1.5 1.5 0 0 1 10 3.5V5" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case "pulse":
      return (
        <svg {...common}>
          <rect x="2" y="2" width="3" height="12" rx="0.5" fill="currentColor" opacity="0.35" />
          <rect x="6.5" y="5" width="3" height="9" rx="0.5" fill="currentColor" opacity="0.55" />
          <rect x="11" y="3" width="3" height="11" rx="0.5" fill="currentColor" />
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
  if (match === "work") return isWorkPath(pathname);
  if (match === "account") return isAccountPath(pathname);
  if (match === "projects") return pathname === "/projects" || pathname.startsWith("/projects/");
  if (match === "activity") return pathname === "/activity" || pathname.startsWith("/activity/");
  return false;
}

type WorkspaceRailProps = {
  userName: string;
  userEmail: string;
  planLabel: string;
  isAdmin?: boolean;
  isBetaEngineer?: boolean;
};

export function WorkspaceRail({
  userName,
  userEmail,
  planLabel,
  isAdmin = false,
  isBetaEngineer = false,
}: WorkspaceRailProps) {
  const pathname = usePathname() ?? "/studio";

  return (
    <aside className="esi-workspace__rail" aria-label="Workspace">
      <EsiHomeLink className="esi-workspace__rail-brand">
        <EsiWordmark className="esi-wordmark" />
        <span className="esi-workspace__rail-tier">{planLabel}</span>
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
        <div className="esi-workspace__rail-user">
          <p className="esi-workspace__rail-user-name">{userName || userEmail}</p>
          {userName && userEmail ? (
            <p className="esi-workspace__rail-user-email">{userEmail}</p>
          ) : null}
        </div>
        <div className="esi-workspace__rail-meta">
          <SignOutButton />
        </div>
      </div>
    </aside>
  );
}
