"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { RailBackLink } from "@/components/layout/RailBackLink";
import { RailProfileDock } from "@/components/layout/RailProfileDock";
import { onHardNavClick } from "@/lib/nav/hard-navigate";

export type FolderNavItem = {
  href: string;
  label: string;
  count?: number;
  /** Warm the destination before click or keyboard activation. */
  onIntent?: () => void;
  /** Short hover hint for what this option opens. */
  hint?: string;
  /** Return true when this item should show active. Defaults to href prefix match. */
  isActive?: (pathname: string, search?: string) => boolean;
};

export type FolderNavGroup = {
  label?: string;
  items: FolderNavItem[];
  compact?: boolean;
};

type FolderRailProps = {
  ariaLabel: string;
  /** Main product rail target. */
  backHref?: string;
  backLabel?: string;
  groups: FolderNavGroup[];
  userName: string;
  userEmail: string;
  planLabel: string;
  appVersion?: string;
  isAdmin?: boolean;
};

function itemActive(pathname: string, search: string, item: FolderNavItem): boolean {
  if (item.isActive) return item.isActive(pathname, search);
  if (item.href === "/admin") {
    return pathname === "/admin" || pathname === "/admin/";
  }
  if (pathname === item.href) return true;
  const base = item.href.split("?")[0];
  return pathname === base || pathname.startsWith(`${base}/`);
}

/**
 * Cursor-style mini-folder sidebar: Back + grouped nav, stagnant while content scrolls.
 * Portfolio / Chronicle / Vault / Models / Admin / Lounge all use this.
 */
export function FolderRail({
  ariaLabel,
  backHref = "/workspace",
  backLabel = "Back",
  groups,
  userName,
  userEmail,
  planLabel,
  isAdmin = false,
}: FolderRailProps) {
  const pathname = usePathname() ?? "/";
  const search = useSearchParams()?.toString() ?? "";
  const router = useRouter();

  return (
    <aside className="esi-workspace__rail esi-workspace__rail--folder" aria-label={ariaLabel}>
      <div className="esi-workspace__rail-brand esi-workspace__rail-brand--back">
        <RailBackLink href={backHref} label={backLabel} />
      </div>

      <nav className="esi-workspace__rail-nav" aria-label={ariaLabel}>
        {groups.map((group, gi) => (
          <div
            key={group.label ?? gi}
            className={`esi-workspace__rail-group${group.compact ? " esi-workspace__rail-group--compact" : ""}`}
          >
            {gi > 0 ? <div className="esi-workspace__rail-divider" aria-hidden /> : null}
            {group.label ? (
              <p className="esi-workspace__rail-group-label" title={group.label}>
                {group.label}
              </p>
            ) : null}
            {group.items.map((item) => {
              const active = itemActive(pathname, search, item);
              return (
                <a
                  key={`${item.href}:${item.label}`}
                  href={item.href}
                  className={`esi-workspace__rail-link${active ? " is-active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  title={item.hint ?? item.label}
                  onMouseEnter={item.onIntent}
                  onFocus={item.onIntent}
                  onPointerDown={item.onIntent}
                  onClick={(e) => {
                    const itemPath = item.href.split(/[?#]/)[0] || item.href;
                    if (
                      itemPath === pathname &&
                      (item.href.includes("?") || (search.length > 0 && !item.href.includes("?")))
                    ) {
                      e.preventDefault();
                      router.replace(item.href, { scroll: false });
                      return;
                    }
                    onHardNavClick(item.href, e);
                  }}
                >
                  <span className="esi-workspace__rail-link-label">{item.label}</span>
                  {typeof item.count === "number" ? (
                    <span className="esi-workspace__rail-link-count">{item.count}</span>
                  ) : null}
                  {item.hint ? (
                    <span className="esi-workspace__rail-hint">{item.hint}</span>
                  ) : null}
                </a>
              );
            })}
          </div>
        ))}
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
