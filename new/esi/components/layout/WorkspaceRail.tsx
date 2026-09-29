"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { RailProfileDock } from "@/components/layout/RailProfileDock";
import { useWorkspaceProducts } from "@/components/layout/WorkspaceProductsContext";
import { onHardNavClick } from "@/lib/nav/hard-navigate";
import { loungeChainInboxHref } from "@/lib/projects/line";
import {
  DOUDS_LOUNGE_PATH,
  isAccountPath,
  isDeskFolderPath,
  isDoudCampusPath,
  isDoudsLoungePath,
} from "@/lib/workspace/nav";

const PRIMARY = [
  { href: "/studio", label: "Chronicle", icon: "time", match: "studio", hint: "Time machine" },
  { href: "/projects", label: "Vault", icon: "vaults", match: "projects", hint: "Public or private vaults" },
  { href: "/dashboard", label: "II.I", icon: "portfolio", match: "dashboard", hint: "II.I feed, search, post, profile" },
  { href: "/dood", label: "Doud", icon: "models", match: "dood", hint: "CAD install" },
  { href: "/doudcampus", label: "Doud Campus", icon: "campus", match: "campus", hint: "Hey, doud" },
  { href: DOUDS_LOUNGE_PATH, label: "Douds Lounge", icon: "campus", match: "douds", hint: "Campus chains" },
  { href: "/desk", label: "Desk", icon: "desk", match: "desk", hint: "Companion app" },
  { href: "/echo", label: "Models", icon: "layers", match: "echo", hint: "Echo" },
  { href: "/activity", label: "Dashboard", icon: "dash", match: "dash", hint: "Plan and settings" },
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
    case "desk":
      return (
        <svg {...common}>
          <rect x="2" y="3" width="12" height="8" rx="1" stroke="currentColor" strokeWidth="1.2" />
          <path d="M5 14h6M8 11v3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case "campus":
      return (
        <svg {...common}>
          <circle cx="5" cy="5.5" r="1.5" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="11" cy="5.5" r="1.5" stroke="currentColor" strokeWidth="1.2" />
          <path
            d="M2.8 12.2c.5-1.7 1.7-2.6 3.2-2.6s2.7.9 3.2 2.6M8.6 12.2c.4-1.4 1.4-2.1 2.6-2.1s2.1.6 2.5 1.8"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "layers":
      return (
        <svg {...common}>
          <path
            d="M8 3 13.5 6 8 9 2.5 6 8 3Z"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M2.5 9.5 8 12.5 13.5 9.5" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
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
    case "flask":
      return (
        <svg {...common}>
          <path
            d="M6 2.5h4M7 2.5v4.2L3.8 12.2A1.6 1.6 0 0 0 5.2 14.5h5.6a1.6 1.6 0 0 0 1.4-2.3L9 6.7V2.5"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M5.2 10.5h5.6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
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
  if (match === "dashboard") {
    return (
      pathname === "/dashboard" ||
      pathname.startsWith("/dashboard/") ||
      pathname === "/portfolio" ||
      pathname.startsWith("/portfolio/")
    );
  }
  if (match === "dood") return pathname === "/dood" || pathname.startsWith("/dood/");
  if (match === "campus") return isDoudCampusPath(pathname) && !isDoudsLoungePath(pathname);
  if (match === "douds") return isDoudsLoungePath(pathname);
  if (match === "desk") return isDeskFolderPath(pathname);
  if (match === "dash") return isAccountPath(pathname);
  if (match === "echo") {
    return (
      pathname === "/echo" ||
      pathname.startsWith("/echo/") ||
      pathname.startsWith("/models/") ||
      pathname === "/connect/rhino" ||
      pathname === "/get-ooo"
    );
  }
  return false;
}

type WorkspaceRailProps = {
  userName: string;
  userEmail: string;
  planLabel: string;
  appVersion: string;
  isAdmin?: boolean;
  isBetaEngineer?: boolean;
  showBetaHub?: boolean;
};

/**
 * Flat main product rail. Clicking Chronicle / Vault / Portfolio / Models / Dashboard /
 * Lounge / Admin replaces this rail with that folder's options (same Dashboard pattern).
 */
export function WorkspaceRail({
  userName,
  userEmail,
  planLabel,
  isAdmin = false,
  isBetaEngineer = false,
  showBetaHub = false,
}: WorkspaceRailProps) {
  const pathname = usePathname() ?? "/studio";
  const searchParams = useSearchParams();
  const loungeHref = loungeChainInboxHref();
  const loungeActive =
    pathname.startsWith("/beta-lounge") ||
    ((pathname === "/explore/line" || pathname.startsWith("/explore/line/")) &&
      (searchParams.get("folder") === "lounge" || searchParams.get("lounge") === "1"));
  const showBeta = showBetaHub || isBetaEngineer || isAdmin;
  const { showDood } = useWorkspaceProducts();
  const showCampus = isAdmin || showDood;
  const items = PRIMARY.filter((item) => {
    if (item.match === "dood") return showDood;
    if (item.match === "campus" || item.match === "douds") return showCampus;
    return true;
  });

  return (
    <aside className="esi-workspace__rail" aria-label="Workspace">
      <a
        href="/workspace"
        className="esi-workspace__rail-brand"
        onClick={(e) => onHardNavClick("/workspace", e)}
      >
        <EsiLogo markOnly markSize={26} />
      </a>

      <nav className="esi-workspace__rail-nav" aria-label="Primary">
        {items.map((item) => {
          const active = isActive(pathname, item.match);
          return (
            <a
              key={item.href}
              href={item.href}
              className={`esi-workspace__rail-link${active ? " is-active" : ""}`}
              aria-current={active ? "page" : undefined}
              title={item.hint}
              onClick={(e) => onHardNavClick(item.href, e)}
            >
              <span className="esi-workspace__rail-icon">
                <RailIcon name={item.icon} />
              </span>
              <span>{item.label}</span>
            </a>
          );
        })}

        {isBetaEngineer || showBeta ? (
          <div className="esi-workspace__rail-divider" aria-hidden />
        ) : null}

        {isBetaEngineer ? (
          <a
            href={loungeHref}
            className={`esi-workspace__rail-link${loungeActive ? " is-active" : ""}`}
            aria-current={loungeActive ? "page" : undefined}
            title="Lounge Line"
            onClick={(e) => onHardNavClick(loungeHref, e)}
          >
            <span className="esi-workspace__rail-icon">
              <RailIcon name="beta" />
            </span>
            <span>Lounge</span>
          </a>
        ) : null}

        {showBeta ? (
          <a
            href="/beta-hub"
            className={`esi-workspace__rail-link${
              pathname === "/beta-hub" || pathname.startsWith("/beta-hub/") ? " is-active" : ""
            }`}
            aria-current={
              pathname === "/beta-hub" || pathname.startsWith("/beta-hub/") ? "page" : undefined
            }
            title="Beta tester home"
            onClick={(e) => onHardNavClick("/beta-hub", e)}
          >
            <span className="esi-workspace__rail-icon">
              <RailIcon name="flask" />
            </span>
            <span>Beta</span>
          </a>
        ) : null}

        {isAdmin ? (
          <a
            href="/admin"
            className={`esi-workspace__rail-link${
              pathname.startsWith("/admin") || pathname.startsWith("/team-chat") ? " is-active" : ""
            }`}
            aria-current={
              pathname.startsWith("/admin") || pathname.startsWith("/team-chat") ? "page" : undefined
            }
            title="Admin OS"
            onClick={(e) => onHardNavClick("/admin", e)}
          >
            <span className="esi-workspace__rail-icon">
              <RailIcon name="analytics" />
            </span>
            <span>Admin</span>
          </a>
        ) : null}
      </nav>

      <div className="esi-workspace__rail-footer">
        <RailProfileDock
          userName={userName}
          userEmail={userEmail}
          planLabel={planLabel}
          isAdmin={isAdmin}
        />
      </div>
    </aside>
  );
}
