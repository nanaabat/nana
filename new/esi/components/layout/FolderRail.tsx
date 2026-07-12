"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "@/components/auth/SignOutButton";

export type FolderNavItem = {
  href: string;
  label: string;
  /** Return true when this item should show active. Defaults to href prefix match. */
  isActive?: (pathname: string) => boolean;
};

export type FolderNavGroup = {
  label?: string;
  items: FolderNavItem[];
};

type FolderRailProps = {
  ariaLabel: string;
  backHref: string;
  backLabel: string;
  groups: FolderNavGroup[];
  userName: string;
  userEmail: string;
  planLabel: string;
  appVersion: string;
  isAdmin?: boolean;
};

function BackIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M10 3 5 8l5 5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function initialFor(name: string, email: string): string {
  const source = (name || email || "E").trim();
  return source.charAt(0).toUpperCase() || "E";
}

function itemActive(pathname: string, item: FolderNavItem): boolean {
  if (item.isActive) return item.isActive(pathname);
  if (item.href === "/admin") {
    return pathname === "/admin" || pathname === "/admin/";
  }
  if (pathname === item.href) return true;
  const base = item.href.split("?")[0];
  return pathname === base || pathname.startsWith(`${base}/`);
}

/**
 * Cursor-style mini-folder sidebar: Back link + grouped nav, stagnant while content scrolls.
 * Used by Dashboard, Admin OS, Lounge, and any future nested folder.
 */
export function FolderRail({
  ariaLabel,
  backHref,
  backLabel,
  groups,
  userName,
  userEmail,
  planLabel,
  appVersion,
  isAdmin = false,
}: FolderRailProps) {
  const pathname = usePathname() ?? "/";
  const displayName = userName || userEmail;
  const initial = initialFor(userName, userEmail);

  return (
    <aside className="esi-workspace__rail esi-workspace__rail--folder" aria-label={ariaLabel}>
      <div className="esi-workspace__rail-brand esi-workspace__rail-brand--back">
        <Link href={backHref} className="esi-workspace__rail-back">
          <span className="esi-workspace__rail-icon">
            <BackIcon />
          </span>
          <span>{backLabel}</span>
        </Link>
      </div>

      <nav className="esi-workspace__rail-nav" aria-label={ariaLabel}>
        {groups.map((group, gi) => (
          <div key={group.label ?? gi} className="esi-workspace__rail-group">
            {gi > 0 ? <div className="esi-workspace__rail-divider" aria-hidden /> : null}
            {group.label ? (
              <p className="esi-workspace__rail-group-label">{group.label}</p>
            ) : null}
            {group.items.map((item) => {
              const active = itemActive(pathname, item);
              return (
                <Link
                  key={`${item.href}:${item.label}`}
                  href={item.href}
                  className={`esi-workspace__rail-link${active ? " is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                >
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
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
