"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { dashboardNavActive, type DashboardNavId } from "@/lib/workspace/nav";

const GROUPS: {
  items: { id: DashboardNavId; href: string; label: string; icon: string }[];
}[] = [
  {
    items: [
      { id: "overview", href: "/activity", label: "Overview", icon: "overview" },
      { id: "settings", href: "/account/profile", label: "Settings", icon: "settings" },
    ],
  },
  {
    items: [
      { id: "plan", href: "/account/plan", label: "Plan", icon: "plan" },
      { id: "desktop", href: "/account/desktop", label: "Desktop", icon: "desktop" },
      { id: "billing", href: "/billing", label: "Billing", icon: "billing" },
    ],
  },
];

function DashIcon({ name }: { name: string }) {
  const common = { width: 16, height: 16, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true as const };
  switch (name) {
    case "back":
      return (
        <svg {...common}>
          <path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "overview":
      return (
        <svg {...common}>
          <path d="M2.5 6.5 8 2.5l5.5 4V13a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V6.5Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      );
    case "settings":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="2.2" stroke="currentColor" strokeWidth="1.2" />
          <path
            d="M8 2.2v1.3M8 12.5v1.3M2.2 8h1.3M12.5 8h1.3M3.9 3.9l.9.9M11.2 11.2l.9.9M3.9 12.1l.9-.9M11.2 4.8l.9-.9"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      );
    case "plan":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="10" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.2" />
          <path d="M5.5 8h5M5.5 10.5h3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case "desktop":
      return (
        <svg {...common}>
          <rect x="2" y="3" width="12" height="8" rx="1" stroke="currentColor" strokeWidth="1.2" />
          <path d="M6 13h4M8 11v2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case "billing":
      return (
        <svg {...common}>
          <rect x="2" y="4" width="12" height="8" rx="1.2" stroke="currentColor" strokeWidth="1.2" />
          <path d="M2 7h12" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case "admin":
      return (
        <svg {...common}>
          <path d="M2 12V8M6 12V5M10 12V9M14 12V3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    default:
      return null;
  }
}

function initialFor(name: string, email: string): string {
  const source = (name || email || "E").trim();
  return source.charAt(0).toUpperCase() || "E";
}

type DashboardRailProps = {
  userName: string;
  userEmail: string;
  planLabel: string;
  appVersion: string;
  isAdmin?: boolean;
};

/** Cursor-style dashboard sidebar: Back + Overview/Settings/Plan…, stagnant while content scrolls. */
export function DashboardRail({
  userName,
  userEmail,
  planLabel,
  appVersion,
  isAdmin = false,
}: DashboardRailProps) {
  const pathname = usePathname() ?? "/activity";
  const displayName = userName || userEmail;
  const initial = initialFor(userName, userEmail);

  return (
    <aside className="esi-workspace__rail esi-workspace__rail--dashboard" aria-label="Dashboard">
      <div className="esi-workspace__rail-brand esi-workspace__rail-brand--back">
        <Link href="/studio" className="esi-workspace__rail-back">
          <span className="esi-workspace__rail-icon">
            <DashIcon name="back" />
          </span>
          <span>Back to Time Machine</span>
        </Link>
      </div>

      <nav className="esi-workspace__rail-nav" aria-label="Dashboard">
        {GROUPS.map((group, gi) => (
          <div key={gi} className="esi-workspace__rail-group">
            {gi > 0 ? <div className="esi-workspace__rail-divider" aria-hidden /> : null}
            {group.items.map((item) => {
              const active = dashboardNavActive(pathname, item.id);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`esi-workspace__rail-link${active ? " is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  <span className="esi-workspace__rail-icon">
                    <DashIcon name={item.icon} />
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}

        {isAdmin ? (
          <>
            <div className="esi-workspace__rail-divider" aria-hidden />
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
                <DashIcon name="admin" />
              </span>
              <span>Admin</span>
            </Link>
          </>
        ) : null}
      </nav>

      <div className="esi-workspace__rail-footer">
        <div className="esi-workspace__rail-user-card esi-workspace__rail-user-card--static">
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
        </div>
        <div className="esi-workspace__rail-meta">
          <SignOutButton />
        </div>
      </div>
    </aside>
  );
}
