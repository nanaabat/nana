"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { SignOutButton } from "@/components/auth/SignOutButton";

const NAV_PUBLIC = [{ href: "/dashboard", label: "Public feed" }] as const;

const NAV_PRIVATE = [
  { href: "/studio", label: "Private studio" },
  { href: "/projects", label: "Vaults" },
  { href: "/get-ooo", label: "Get OOO" },
] as const;

const NAV_ACCOUNT = [
  { href: "/activity", label: "Esi pulse" },
  { href: "/billing", label: "Billing & Plan" },
  { href: "/settings", label: "Settings" },
] as const;

interface SidebarProps {
  userName: string;
  userEmail: string;
  planLabel: string;
}

function NavGroup({
  title,
  items,
  pathname,
}: {
  title: string;
  items: readonly { href: string; label: string }[];
  pathname: string;
}) {
  return (
    <div className="esi-sidebar__group mb-4">
      <p className="esi-sidebar__group-label px-3 pb-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--esi-text-muted)]">
        {title}
      </p>
      <ul className="flex flex-col gap-0.5">
        {items.map(({ href, label }) => {
          const isActive =
            pathname === href ||
            (href !== "/dashboard" && pathname.startsWith(`${href}/`)) ||
            (href === "/projects" && pathname.startsWith("/projects/"));
          return (
            <li key={href}>
              <Link
                href={href}
                className={`esi-sidebar__nav-link block rounded-lg px-3 py-2 text-sm transition ${
                  isActive
                    ? "bg-[var(--esi-surface-elevated)] text-[var(--esi-text)] font-medium"
                    : "text-[var(--esi-text-muted)] hover:bg-[var(--esi-surface-elevated)] hover:text-[var(--esi-text)]"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Sidebar({ userName, userEmail, planLabel }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside
      className="esi-sidebar flex h-full w-56 flex-col border-r border-[var(--esi-border)] bg-[var(--esi-surface)]"
      aria-label="Main navigation"
    >
      <div className="esi-sidebar__user border-b border-[var(--esi-border)] p-4">
        <p className="esi-sidebar__user-name truncate font-medium text-[var(--esi-text)]">
          {userName || userEmail}
        </p>
        {userName && userEmail && (
          <p className="esi-sidebar__user-email truncate text-xs text-[var(--esi-text-muted)]">
            {userEmail}
          </p>
        )}
        <div className="esi-sidebar__plan mt-2">
          <Badge variant="accent">{planLabel}</Badge>
        </div>
      </div>

      <nav className="esi-sidebar__nav flex-1 p-2" aria-label="App navigation">
        <NavGroup title="Public" items={NAV_PUBLIC} pathname={pathname} />
        <NavGroup title="Private" items={NAV_PRIVATE} pathname={pathname} />
        <NavGroup title="Account" items={NAV_ACCOUNT} pathname={pathname} />
      </nav>

      <div className="esi-sidebar__footer flex flex-col gap-2 border-t border-[var(--esi-border)] p-3 text-xs text-[var(--esi-text-muted)]">
        <SignOutButton />
        <span>
          <a href="#" className="hover:text-[var(--esi-text)]">Help</a>
          {" · "}
          <a href="#" className="hover:text-[var(--esi-text)]">Docs</a>
        </span>
      </div>
    </aside>
  );
}
