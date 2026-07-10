"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { II1_BRAND } from "@/lib/morpho/post-formats";

export type Ii1NavId = "home" | "search" | "explore" | "activity" | "profile" | "create";

type Props = {
  children: ReactNode;
  active?: Ii1NavId;
};

function NavIcon({ children, label }: { children: ReactNode; label: string }) {
  return (
    <span className="ii1-nav__icon" aria-hidden>
      {children}
      <span className="sr-only">{label}</span>
    </span>
  );
}

const LINKS: { id: Ii1NavId; href: string; label: string; icon: ReactNode }[] = [
  {
    id: "home",
    href: "/explore",
    label: "Home",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path
          d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5.5v-6h-3v6H5a1 1 0 0 1-1-1v-9.5Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "search",
    href: "/explore/search",
    label: "Search",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="11" cy="11" r="6.25" stroke="currentColor" strokeWidth="1.5" />
        <path d="m16 16 3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: "explore",
    href: "/explore/search",
    label: "Explore",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="m14.8 9.2-1.6 4.6-4.6 1.6 1.6-4.6 4.6-1.6Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "activity",
    href: "/explore/activity",
    label: "Activity",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 20s-7-4.4-7-9.2A3.8 3.8 0 0 1 12 7.5a3.8 3.8 0 0 1 7 3.3C19 15.6 12 20 12 20Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "profile",
    href: "/explore/profile",
    label: "Profile",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="9" r="3.25" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M5.5 19.2c1.6-2.6 3.8-3.9 6.5-3.9s4.9 1.3 6.5 3.9"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    id: "create",
    href: "/explore/create",
    label: "Create",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
        <rect x="4.5" y="4.5" width="15" height="15" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M12 8.5v7M8.5 12h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
  },
];

export function Ii1DesktopShell({ children, active = "home" }: Props) {
  return (
    <div className="ii1-app">
      <aside className="ii1-nav" aria-label="II.I">
        <p className="ii1-nav__brand">
          <span className="ii1-nav__mark">{II1_BRAND.mark}</span>
          <span className="ii1-nav__tag">{II1_BRAND.tagline}</span>
        </p>

        <nav className="ii1-nav__links">
          {LINKS.map((link) => (
            <Link
              key={link.id}
              href={link.href}
              className={`ii1-nav__link${active === link.id ? " is-active" : ""}`}
              aria-label={link.label}
              aria-current={active === link.id ? "page" : undefined}
            >
              <NavIcon label={link.label}>{link.icon}</NavIcon>
            </Link>
          ))}
        </nav>

        <button type="button" className="ii1-nav__menu" aria-label="Menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M5 7h14M5 12h14M5 17h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </aside>

      <div className="ii1-app__body">{children}</div>
    </div>
  );
}
