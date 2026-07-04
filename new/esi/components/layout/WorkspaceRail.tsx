"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { EsiWordmark } from "@/components/brand/EsiWordmark";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { SignOutButton } from "@/components/auth/SignOutButton";

const PRIMARY = [
  { href: "/studio", label: "Time machine", icon: "timeline" },
  { href: "/echo", label: "Echo", icon: "echo" },
  { href: "/dashboard", label: "Portfolio", icon: "portfolio" },
  { href: "/projects", label: "Vaults", icon: "vaults" },
] as const;

const SECONDARY = [
  { href: "/activity", label: "Pulse", icon: "pulse" },
  { href: "/settings", label: "Settings", icon: "settings" },
  { href: "/billing", label: "Plan", icon: "plan" },
] as const;

function RailIcon({ name }: { name: string }) {
  const common = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true as const };
  switch (name) {
    case "timeline":
      return (
        <svg {...common}>
          <path d="M2 8h12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="4" cy="8" r="1.5" fill="currentColor" />
          <circle cx="8" cy="8" r="2" fill="currentColor" />
          <circle cx="12" cy="8" r="1.5" fill="currentColor" />
        </svg>
      );
    case "portfolio":
      return (
        <svg {...common}>
          <rect x="2" y="3" width="12" height="10" rx="1.2" stroke="currentColor" strokeWidth="1.2" />
          <path d="M2 6h12" stroke="currentColor" strokeWidth="1.2" />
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
    case "settings":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.2" />
          <path
            d="M8 1.5v1.2M8 13.3v1.2M1.5 8h1.2M13.3 8h1.2M3.4 3.4l.85.85M11.75 11.75l.85.85M3.4 12.6l.85-.85M11.75 4.25l.85-.85"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
        </svg>
      );
    case "echo":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="8" cy="8" r="2.5" stroke="currentColor" strokeWidth="1.2" opacity="0.55" />
        </svg>
      );
    case "plan":
      return (
        <svg {...common}>
          <path d="M2 4h12v9H2z" stroke="currentColor" strokeWidth="1.2" />
          <path d="M2 7h12" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case "analytics":
      return (
        <svg {...common}>
          <path d="M2 12V8M6 12V5M10 12V9M14 12V3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case "beta":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.2" />
          <path d="M5.5 8h5M8 5.5v5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case "teamchat":
      return (
        <svg {...common}>
          <path d="M2.5 4.5h4v4h-4zM9.5 4.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    default:
      return null;
  }
}

function isActive(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  if (href === "/dashboard" && pathname === "/dashboard") return true;
  if (href === "/projects" && pathname.startsWith("/projects/")) return true;
  if (href !== "/dashboard" && href !== "/studio" && href !== "/echo" && pathname.startsWith(`${href}/`))
    return true;
  return false;
}

const BETA_LINK = { href: "/beta-lounge", label: "Beta lounge", icon: "beta" } as const;
const TEAM_CHAT_LINK = { href: "/team-chat", label: "Team chat", icon: "teamchat" } as const;
const ADMIN_LINK = { href: "/admin", label: "Admin", icon: "analytics" } as const;

type WorkspaceRailProps = {
  userName: string;
  userEmail: string;
  planLabel: string;
  isAdmin?: boolean;
  isBetaEngineer?: boolean;
};

type RailItem = { href: string; label: string; icon: string };

export function WorkspaceRail({ userName, userEmail, planLabel, isAdmin = false, isBetaEngineer = false }: WorkspaceRailProps) {
  const pathname = usePathname() ?? "/studio";

  function link(item: RailItem) {
    const active = isActive(pathname, item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        className={`esi-workspace__rail-link${active ? " is-active" : ""}`}
      >
        <span className="esi-workspace__rail-icon">
          <RailIcon name={item.icon} />
        </span>
        <span>{item.label}</span>
      </Link>
    );
  }

  return (
    <aside className="esi-workspace__rail" aria-label="Workspace">
      <EsiHomeLink className="esi-workspace__rail-brand">
        <EsiWordmark className="esi-wordmark" />
        <span className="esi-workspace__rail-tier">{planLabel}</span>
      </EsiHomeLink>

      <nav className="esi-workspace__rail-nav" aria-label="Primary">
        {PRIMARY.map(link)}
        <div className="esi-workspace__rail-divider" aria-hidden />
        {SECONDARY.map(link)}
      {isBetaEngineer ? (
        <>
          <div className="esi-workspace__rail-divider" aria-hidden />
          {link(BETA_LINK)}
        </>
      ) : null}
      {isAdmin ? (
        <>
          <div className="esi-workspace__rail-divider" aria-hidden />
          {link(TEAM_CHAT_LINK)}
          {link(ADMIN_LINK)}
        </>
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
          <a href="/download/desktop">Desktop</a>
        </div>
      </div>
    </aside>
  );
}
