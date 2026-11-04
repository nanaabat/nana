"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LEGAL_NAV } from "@/lib/legal/legal-nav";

function isActive(pathname: string, href: string) {
  if (href === "/legal") return pathname === "/legal";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function LegalSidebar() {
  const pathname = usePathname();

  return (
    <aside className="esi-careers-page__sidebar" aria-label="Legal">
      {LEGAL_NAV.filter((item) => item.href === "/legal/privacy" || item.href === "/legal/terms").map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={
              active
                ? "esi-careers-page__sidebar-link esi-careers-page__sidebar-link--active"
                : "esi-careers-page__sidebar-link"
            }
            aria-current={active ? "page" : undefined}
          >
            {item.label}
          </Link>
        );
      })}
    </aside>
  );
}
