"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { EsiLogoMark } from "@/components/brand/EsiLogo";
import { createSupabaseBrowserClient } from "@/lib/db/client";
import { isSupabaseConfigured } from "@/lib/auth/supabase-config";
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
    href: "/explore/discover",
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

function activeFromPath(pathname: string | null): Ii1NavId | null {
  if (!pathname) return null;
  if (pathname === "/explore" || pathname === "/explore/") return "home";
  if (pathname.startsWith("/explore/search")) return "search";
  if (pathname.startsWith("/explore/discover")) return "explore";
  if (pathname.startsWith("/explore/activity")) return "activity";
  if (pathname.startsWith("/explore/profile") || pathname.startsWith("/u/")) return "profile";
  if (pathname.startsWith("/explore/create")) return "create";
  return null;
}

const MENU_LINKS = [
  { href: "/studio", label: "Time machine" },
  { href: "/account/profile", label: "Account settings" },
  { href: "/account/plan", label: "Plan" },
  { href: "/pricing", label: "Pricing" },
  { href: "/begin", label: "Begin with Esi" },
] as const;

export function Ii1DesktopShell({ children, active }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const resolved = activeFromPath(pathname) ?? active ?? "home";
  const [menuOpen, setMenuOpen] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const res = await fetch("/api/profile", { credentials: "include" });
        if (!cancelled) setSignedIn(res.ok);
      } catch {
        if (!cancelled) setSignedIn(false);
      }
    }
    void check();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    function onPointer(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [menuOpen]);

  async function signOut() {
    try {
      if (isSupabaseConfigured()) {
        const supabase = createSupabaseBrowserClient();
        await supabase.auth.signOut();
      }
    } catch {
      // continue
    }
    setMenuOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <div className="ii1-app">
      <aside className="ii1-nav" aria-label="II.I">
        <Link href="/welcome" className="ii1-nav__brand" aria-label={`${II1_BRAND.mark} welcome`}>
          <span className="ii1-nav__mark">{II1_BRAND.mark}</span>
        </Link>

        <nav className="ii1-nav__links">
          {LINKS.map((link) => (
            <Link
              key={link.id}
              href={link.href}
              className={`ii1-nav__link${resolved === link.id ? " is-active" : ""}`}
              aria-label={link.label}
              aria-current={resolved === link.id ? "page" : undefined}
            >
              <NavIcon label={link.label}>{link.icon}</NavIcon>
            </Link>
          ))}
        </nav>

        <div className="ii1-nav__footer">
          <Link
            href="/dashboard"
            className={`ii1-nav__link${pathname?.startsWith("/dashboard") ? " is-active" : ""}`}
            aria-label="Dashboard"
            aria-current={pathname?.startsWith("/dashboard") ? "page" : undefined}
          >
            <NavIcon label="Dashboard">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
                <rect x="4" y="4" width="7" height="7" rx="1.25" stroke="currentColor" strokeWidth="1.5" />
                <rect x="13" y="4" width="7" height="4.5" rx="1.25" stroke="currentColor" strokeWidth="1.5" />
                <rect x="13" y="10.5" width="7" height="9.5" rx="1.25" stroke="currentColor" strokeWidth="1.5" />
                <rect x="4" y="13" width="7" height="7" rx="1.25" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </NavIcon>
          </Link>

          <Link href="/" className="ii1-nav__link ii1-nav__link--esi" aria-label="Esi landing page">
            <NavIcon label="Esi">
              <EsiLogoMark size={22} />
            </NavIcon>
          </Link>

          <div className="ii1-nav__menu-wrap" ref={menuRef}>
            <button
              type="button"
              className={`ii1-nav__menu${menuOpen ? " is-open" : ""}`}
              aria-label="Menu"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M5 7h14M5 12h14M5 17h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>

            {menuOpen ? (
              <div id={menuId} className="ii1-nav__panel" role="menu">
                {MENU_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="ii1-nav__panel-link"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                  >
                    {item.label}
                  </Link>
                ))}
                <div className="ii1-nav__panel-sep" aria-hidden />
                {signedIn ? (
                  <button
                    type="button"
                    className="ii1-nav__panel-link ii1-nav__panel-link--btn"
                    role="menuitem"
                    onClick={() => void signOut()}
                  >
                    Sign out
                  </button>
                ) : (
                  <Link
                    href={`/login?next=${encodeURIComponent(pathname || "/explore")}`}
                    className="ii1-nav__panel-link"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                  >
                    Sign in
                  </Link>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </aside>

      <div className="ii1-app__body">{children}</div>
    </div>
  );
}
