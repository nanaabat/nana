"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/Badge";
import { SignOutButton } from "@/components/auth/SignOutButton";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/projects", label: "Vaults" },
  { href: "/activity", label: "Activity" },
  { href: "/billing", label: "Billing & Plan" },
  { href: "/settings", label: "Settings" },
] as const;

interface SidebarProps {
  userName: string;
  userEmail: string;
  planLabel: string;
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
        <ul className="flex flex-col gap-0.5">
          {NAV_ITEMS.map(({ href, label }) => {
            const isActive = pathname === href || pathname.startsWith(`${href}/`);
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
      </nav>

      <div className="esi-sidebar__footer flex flex-col gap-2 border-t border-[var(--esi-border)] p-3 text-xs text-[var(--esi-text-muted)]">
        <SignOutButton />
        <span>
          <Link href="/docs/help" className="hover:text-[var(--esi-text)]">
            Help
          </Link>
          {" · "}
          <Link href="/docs/get-started/welcome" className="hover:text-[var(--esi-text)]">
            Docs
          </Link>
        </span>
      </div>
    </aside>
  );
}
