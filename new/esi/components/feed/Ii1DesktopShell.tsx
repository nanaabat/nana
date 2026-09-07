"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { EsiLogoMark } from "@/components/brand/EsiLogo";
import { Ii1AnimatedMark } from "@/components/brand/Ii1AnimatedMark";
import { signOutFromBrowser } from "@/lib/auth/sign-out-client";
import { authEntryPathFromCookie } from "@/lib/auth/auth-entry-client";
import { onHardNavClick, shouldHardNavIi1PhoneTab } from "@/lib/nav/hard-navigate";
import { II1_PHONE_PAGER_TABS, phoneTabShellHref, type Ii1PhonePagerTabId } from "@/lib/nav/phone-tabs";
import { switchPhonePagerTab, openPhoneStackRoom, usePhonePagerUi } from "@/lib/nav/phone-pager-ui";
import { II1_BRAND } from "@/lib/morpho/post-formats";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";
import { sanitizeAvatarUrl } from "@/lib/profile/avatar-url";
import { isPublicVaultIi1Path } from "@/lib/projects/public-vault-path";
import { usePhonePageSwipe } from "@/hooks/usePhonePageSwipe";

export type Ii1NavId =
  | "home"
  | "search"
  | "explore"
  | "activity"
  | "profile"
  | "create"
  | "messages";

type Props = {
  children: ReactNode;
  active?: Ii1NavId;
  /** Force phone chrome (used by /explore/phone preview) */
  phonePreview?: boolean;
  /** When set (phone preview), tab taps stay in-frame instead of hard-navigating. */
  onPhoneTabSelect?: (id: Ii1NavId) => void;
};

function NavIcon({ children, label }: { children: ReactNode; label: string }) {
  return (
    <span className="ii1-nav__icon" aria-hidden>
      {children}
      <span className="sr-only">{label}</span>
    </span>
  );
}

const ICONS = {
  home: (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3.5" y="4.5" width="7.2" height="7.2" rx="1.2" stroke="currentColor" strokeWidth="2" />
      <rect x="13.3" y="4.5" width="7.2" height="7.2" rx="1.2" stroke="currentColor" strokeWidth="2" />
      <rect x="3.5" y="14.3" width="7.2" height="7.2" rx="1.2" stroke="currentColor" strokeWidth="2" />
      <rect x="13.3" y="14.3" width="7.2" height="7.2" rx="1.2" stroke="currentColor" strokeWidth="2" />
    </svg>
  ),
  search: (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="11" cy="11" r="6.6" stroke="currentColor" strokeWidth="2.15" />
      <path d="m16.2 16.2 4 4" stroke="currentColor" strokeWidth="2.15" strokeLinecap="round" />
    </svg>
  ),
  explore: (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 3.2v17.6M8.2 6.4c2.1-1.2 5.5-1.2 7.6 0M8.2 12c2.1-1.2 5.5-1.2 7.6 0M8.2 17.6c2.1-1.2 5.5-1.2 7.6 0"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
    </svg>
  ),
  activity: (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 20.4s-7.4-4.5-7.4-9.5A4 4 0 0 1 12 7.2a4 4 0 0 1 7.4 3.7c0 5-7.4 9.5-7.4 9.5Z"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinejoin="round"
      />
    </svg>
  ),
  profile: (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="8.6" r="3.6" stroke="currentColor" strokeWidth="2.15" />
      <path
        d="M4.6 19.6c1.7-2.8 4.1-4.2 7.4-4.2s5.7 1.4 7.4 4.2"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinecap="round"
      />
    </svg>
  ),
  create: (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="4" y="4" width="16" height="16" rx="0" stroke="currentColor" strokeWidth="2.15" />
      <path d="M12 8v8M8 12h8" stroke="currentColor" strokeWidth="2.15" strokeLinecap="round" />
    </svg>
  ),
  messages: (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M5.5 6.5h13a2.2 2.2 0 0 1 2.2 2.2v6.3a2.2 2.2 0 0 1-2.2 2.2H9.6L5.5 19.5V8.7a2.2 2.2 0 0 1 2-2.2Z"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinejoin="round"
      />
    </svg>
  ),
  discover: (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="8.4" stroke="currentColor" strokeWidth="2.1" />
      <path
        d="M12 7.2v5.1l3.4 2"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
} as const;

/** Desktop left rail: phone-first order plus create/activity */
const DESKTOP_LINKS: { id: Ii1NavId; href: string; label: string; icon: ReactNode }[] = [
  { id: "home", href: "/explore", label: "Ladder", icon: ICONS.home },
  { id: "profile", href: "/explore/profile", label: "Profile", icon: ICONS.profile },
  { id: "messages", href: "/explore/line", label: "Line", icon: ICONS.messages },
  { id: "search", href: "/explore/search", label: "Search", icon: ICONS.search },
  { id: "explore", href: "/explore/discover", label: "Chronicle", icon: ICONS.discover },
  { id: "create", href: "/explore/create", label: "Create", icon: ICONS.create },
  { id: "activity", href: "/explore/activity", label: "Activity", icon: ICONS.activity },
];

/** Phone bottom tabs: Ladder · Profile · Line · Search · Chronicle */
const PHONE_TAB_ICONS = {
  home: ICONS.home,
  profile: ICONS.profile,
  messages: ICONS.messages,
  search: ICONS.search,
  explore: ICONS.discover,
} as const;

const PHONE_TABS: { id: Ii1PhonePagerTabId; href: string; label: string; icon: ReactNode }[] =
  II1_PHONE_PAGER_TABS.map((tab) => ({
    id: tab.id,
    href: tab.href,
    label: tab.label,
    icon: PHONE_TAB_ICONS[tab.id],
  }));

const PROFILE_SETTINGS_HREF = "/explore/profile/settings";

/**
 * IG-style: hamburger on Main Ladder (home) and Main profile opens Settings and activity.
 * Other tabs keep the overflow menu. Settings page itself does not re-link to settings.
 */
function hamburgerOpensProfileSettings(
  pathname: string | null,
  resolved: Ii1NavId | null,
): boolean {
  if (!pathname) return resolved === "home" || resolved === "profile";
  if (pathname.startsWith("/explore/profile/settings")) return false;
  if (pathname.startsWith("/u/")) return true;
  if (resolved === "home" || resolved === "profile") return true;
  return false;
}

/** Public `/u/{handle}` (peer or self from a username tap): show Back to prior feed. */
function isMainPublicProfilePath(pathname: string | null): boolean {
  return Boolean(pathname?.startsWith("/u/"));
}

function PhoneTopBackIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M14.5 6 9 12l5.5 6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function HamburgerIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M5 7h14M5 12h14M5 17h14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function activeFromPath(pathname: string | null): Ii1NavId | null {
  if (!pathname) return null;
  if (pathname.startsWith("/explore/phone")) return "home";
  if (pathname === "/explore" || pathname === "/explore/") return "home";
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) return "home";
  if (pathname.startsWith("/explore/search") || pathname.startsWith("/portfolio/search")) {
    return "search";
  }
  if (pathname.startsWith("/explore/discover") || pathname.startsWith("/portfolio/discover")) {
    return "explore";
  }
  if (
    pathname.startsWith("/explore/line") ||
    pathname.startsWith("/explore/messages") ||
    pathname.startsWith("/portfolio/messages") ||
    pathname.startsWith("/portfolio/line")
  ) {
    return "messages";
  }
  if (pathname.startsWith("/explore/activity") || pathname.startsWith("/portfolio/activity")) {
    return "activity";
  }
  if (
    pathname.startsWith("/explore/profile") ||
    pathname.startsWith("/portfolio/profile") ||
    pathname.startsWith("/u/")
  ) {
    return "profile";
  }
  if (pathname.startsWith("/explore/create") || pathname.startsWith("/portfolio/post")) {
    return "create";
  }
  return null;
}

const MENU_LINKS = [
  { href: "/explore/install", label: "Install II.I" },
  { href: "/explore/phone", label: "II.I iPhone" },
  { href: "/explore/discover", label: "Chronicle" },
  { href: "/dashboard", label: "II.I feed" },
  { href: "/studio", label: "Chronicle" },
  { href: "/account/profile", label: "Account settings" },
  { href: "/account/plan", label: "Plan" },
  { href: "/", label: "Esi landing" },
  { href: "/welcome", label: "Welcome" },
] as const;

function MenuPanel({
  menuId,
  signedIn,
  pathname,
  onClose,
  onSignOut,
  profileFirst = false,
}: {
  menuId: string;
  signedIn: boolean | null;
  pathname: string | null;
  onClose: () => void;
  onSignOut: () => void;
  /** When true (profile chrome), Settings and activity lead the sheet. */
  profileFirst?: boolean;
}) {
  return (
    <div id={menuId} className="ii1-nav__panel" role="menu">
      {profileFirst ? (
        <>
          <Link
            href={PROFILE_SETTINGS_HREF}
            className="ii1-nav__panel-link"
            role="menuitem"
            onClick={(e) => {
              onClose();
              onHardNavClick(PROFILE_SETTINGS_HREF, e);
            }}
          >
            Settings and activity
          </Link>
          <Link
            href="/explore/activity"
            className="ii1-nav__panel-link"
            role="menuitem"
            onClick={(e) => {
              onClose();
              onHardNavClick("/explore/activity", e);
            }}
          >
            Activity
          </Link>
          <div className="ii1-nav__panel-sep" aria-hidden />
        </>
      ) : null}
      {MENU_LINKS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="ii1-nav__panel-link"
          role="menuitem"
          onClick={onClose}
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
          onClick={onSignOut}
        >
          Sign out
        </button>
      ) : (
        <Link
          href={ii1WelcomeHref({ tab: "signin", next: pathname || "/explore" })}
          className="ii1-nav__panel-link"
          role="menuitem"
          onClick={onClose}
        >
          Sign in
        </Link>
      )}
    </div>
  );
}

export function Ii1DesktopShell({
  children,
  active,
  phonePreview = false,
  onPhoneTabSelect,
}: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const pagerUi = usePhonePagerUi();
  const pathResolved = activeFromPath(pathname) ?? active ?? "home";
  // Chrome follows the tab the user asked for (Line dock: paint first).
  const resolved = phonePreview
    ? (active ?? "home")
    : pagerUi.displayTabId && pathResolved !== "create" && pathResolved !== "activity"
      ? pagerUi.displayTabId
      : pathResolved;
  const [menuOpen, setMenuOpen] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [viewerAvatarUrl, setViewerAvatarUrl] = useState<string | null>(null);
  const [viewerHandle, setViewerHandle] = useState<string | null>(null);
  const menuId = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const phoneMenuRef = useRef<HTMLDivElement>(null);
  const pagerStageRef = useRef<HTMLDivElement>(null);
  const pagerPeekRef = useRef<HTMLDivElement>(null);
  const [phoneSwipeOn, setPhoneSwipeOn] = useState(phonePreview);

  const commitPhonePage = useCallback(
    (href: string, id: Ii1PhonePagerTabId) => {
      if (phonePreview && onPhoneTabSelect) {
        onPhoneTabSelect(id);
        return;
      }
      if (typeof window === "undefined") return;
      if (shouldHardNavIi1PhoneTab(pathname, href)) {
        window.location.assign(href);
        return;
      }
      // Line dock: paint + /explore?tab= only. No Next router.
      switchPhonePagerTab(id);
    },
    [onPhoneTabSelect, pathname, phonePreview],
  );

  const { swiping, peek, peekStyle, stageClassName } = usePhonePageSwipe({
    enabled: phoneSwipeOn,
    currentId: resolved,
    pathname,
    stageRef: pagerStageRef,
    peekRef: pagerPeekRef,
    onCommit: commitPhonePage,
  });

  useEffect(() => {
    if (phonePreview) {
      setPhoneSwipeOn(true);
      return;
    }
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 820px)");
    const sync = () => setPhoneSwipeOn(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [phonePreview]);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const res = await fetch("/api/profile", { credentials: "include" });
        if (!cancelled) setSignedIn(res.ok);
        if (!res.ok) {
          if (!cancelled) {
            setViewerAvatarUrl(null);
            setViewerHandle(null);
          }
          return;
        }
        const data = (await res.json().catch(() => ({}))) as {
          public?: { avatarUrl?: string | null; handle?: string | null };
        };
        const url = sanitizeAvatarUrl(data.public?.avatarUrl ?? null);
        const handle =
          typeof data.public?.handle === "string" ? data.public.handle.replace(/^@/, "").trim() : "";
        if (!cancelled) {
          setViewerAvatarUrl(url);
          setViewerHandle(handle || null);
        }
      } catch {
        if (!cancelled) {
          setSignedIn(false);
          setViewerAvatarUrl(null);
          setViewerHandle(null);
        }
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
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || phoneMenuRef.current?.contains(t)) return;
      setMenuOpen(false);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [menuOpen]);

  function openOverflowMenu() {
    setMenuOpen((v) => !v);
  }

  function goMainProfileBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      window.history.back();
      return;
    }
    const homeHref = phoneTabShellHref("home");
    if (phonePreview && onPhoneTabSelect) {
      onPhoneTabSelect("home");
      return;
    }
    if (shouldHardNavIi1PhoneTab(pathname, homeHref)) {
      window.location.assign(homeHref);
      return;
    }
    switchPhonePagerTab("home");
  }

  async function signOut() {
    try {
      await signOutFromBrowser();
    } catch {
      // continue
    }
    setMenuOpen(false);
    router.push("/");
    router.refresh();
  }

  const shellClass = [
    "ii1-app",
    phonePreview ? "ii1-app--phone-preview" : "",
    pathname?.startsWith("/m/") ? "ii1-app--share" : "",
    isPublicVaultIi1Path(pathname) ? "ii1-app--vault" : "",
    swiping ? "is-phone-pager-swiping" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const brandHref =
    signedIn === true ? "/explore" : signedIn === false ? authEntryPathFromCookie("/explore") : "/explore";

  const pathProfileHandle = (() => {
    if (!pathname?.startsWith("/u/")) return null;
    const raw = pathname.split("/")[2] ?? "";
    try {
      return decodeURIComponent(raw).replace(/^@/, "").trim() || null;
    } catch {
      return raw.replace(/^@/, "").trim() || null;
    }
  })();
  const onPublicProfilePath = isMainPublicProfilePath(pathname);
  const phoneTopProfile =
    (resolved === "profile" || onPublicProfilePath) &&
    !pathname?.startsWith("/explore/profile/settings");
  const phoneProfileHandle = pathProfileHandle || viewerHandle;
  const showPhoneProfileBack = onPublicProfilePath;
  const hamburgerToSettings = hamburgerOpensProfileSettings(pathname, resolved);

  return (
    <div className={shellClass} data-ii1-tab={resolved}>
      {/* Desktop left rail */}
      <aside className="ii1-nav ii1-nav--desktop" aria-label="II.I">
        <Link href={brandHref} className="ii1-nav__brand" aria-label={`${II1_BRAND.mark} home`}>
          <Ii1AnimatedMark mode="compact" className="ii1-nav__live" />
        </Link>

        <nav className="ii1-nav__links">
          {DESKTOP_LINKS.map((link) => (
            <a
              key={link.id}
              href={
                link.id === "home" ||
                link.id === "profile" ||
                link.id === "messages" ||
                link.id === "search" ||
                link.id === "explore"
                  ? phoneTabShellHref(link.id)
                  : link.href
              }
              className={`ii1-nav__link${resolved === link.id ? " is-active" : ""}`}
              aria-label={link.label}
              aria-current={resolved === link.id ? "page" : undefined}
              onClick={(e) => {
                if (
                  link.id === "home" ||
                  link.id === "profile" ||
                  link.id === "messages" ||
                  link.id === "search" ||
                  link.id === "explore"
                ) {
                  if (resolved === link.id) {
                    e.preventDefault();
                    return;
                  }
                  if (shouldHardNavIi1PhoneTab(pathname, link.href)) {
                    onHardNavClick(link.href, e);
                    return;
                  }
                  e.preventDefault();
                  switchPhonePagerTab(link.id);
                  return;
                }
                onHardNavClick(link.href, e);
              }}
            >
              <NavIcon label={link.label}>{link.icon}</NavIcon>
            </a>
          ))}
        </nav>

        <div className="ii1-nav__footer">
          <a
            href="/dashboard"
            className={`ii1-nav__link${pathname?.startsWith("/dashboard") ? " is-active" : ""}`}
            aria-label="Dashboard"
            onClick={(e) => onHardNavClick("/dashboard", e)}
          >
            <NavIcon label="Dashboard">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
                <rect x="4" y="4" width="7" height="7" rx="1.25" stroke="currentColor" strokeWidth="1.5" />
                <rect x="13" y="4" width="7" height="4.5" rx="1.25" stroke="currentColor" strokeWidth="1.5" />
                <rect x="13" y="10.5" width="7" height="9.5" rx="1.25" stroke="currentColor" strokeWidth="1.5" />
                <rect x="4" y="13" width="7" height="7" rx="1.25" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </NavIcon>
          </a>

          <a
            href="/"
            className="ii1-nav__link"
            aria-label="Esi landing page"
            onClick={(e) => onHardNavClick("/", e)}
          >
            <NavIcon label="Esi">
              <EsiLogoMark size={22} />
            </NavIcon>
          </a>

          <div className="ii1-nav__menu-wrap" ref={menuRef}>
            {hamburgerToSettings ? (
              <button
                type="button"
                className={`ii1-nav__menu${menuOpen ? " is-open" : ""}`}
                aria-label="Settings and activity"
                aria-expanded={menuOpen}
                aria-controls={menuId}
                onClick={openOverflowMenu}
              >
                <HamburgerIcon />
              </button>
            ) : (
              <button
                type="button"
                className={`ii1-nav__menu${menuOpen ? " is-open" : ""}`}
                aria-label="Menu"
                aria-expanded={menuOpen}
                aria-controls={menuId}
                onClick={openOverflowMenu}
              >
                <HamburgerIcon />
              </button>
            )}
            {menuOpen ? (
              <MenuPanel
                menuId={menuId}
                signedIn={signedIn}
                pathname={pathname}
                onClose={() => setMenuOpen(false)}
                onSignOut={() => void signOut()}
                profileFirst={hamburgerToSettings}
              />
            ) : null}
          </div>
        </div>
      </aside>

      <div
        ref={pagerStageRef}
        className={stageClassName}
      >
      {/* iPhone top bar */}
      <header
        className={`ii1-phone-top${phoneTopProfile ? " ii1-phone-top--profile" : ""}${
          showPhoneProfileBack ? " ii1-phone-top--back" : ""
        }`}
        aria-label="II.I phone"
      >
        {showPhoneProfileBack ? (
          <button
            type="button"
            className="ii1-phone-top__btn ii1-phone-top__back"
            aria-label="Back"
            onClick={goMainProfileBack}
          >
            <PhoneTopBackIcon />
          </button>
        ) : phoneTopProfile ? (
          phonePreview && onPhoneTabSelect ? (
            <button
              type="button"
              className="ii1-phone-top__btn ii1-phone-top__create"
              aria-label="Create"
              onClick={() => onPhoneTabSelect("create")}
            >
              {ICONS.create}
            </button>
          ) : (
            <button
              type="button"
              className="ii1-phone-top__btn ii1-phone-top__create"
              aria-label="Create"
              onClick={() => openPhoneStackRoom("create")}
            >
              {ICONS.create}
            </button>
          )
        ) : phonePreview && onPhoneTabSelect ? (
          <button
            type="button"
            className="ii1-phone-top__brand"
            aria-label={`${II1_BRAND.mark} home`}
            onClick={() => onPhoneTabSelect("home")}
          >
            <Ii1AnimatedMark mode="compact" className="ii1-phone-top__live" />
          </button>
        ) : (
          <Link href={brandHref} className="ii1-phone-top__brand" aria-label={`${II1_BRAND.mark} home`}>
            <Ii1AnimatedMark mode="compact" className="ii1-phone-top__live" />
          </Link>
        )}
        {phoneTopProfile && phoneProfileHandle ? (
          <p className="ii1-phone-top__handle" aria-label={`@${phoneProfileHandle}`}>
            @{phoneProfileHandle}
          </p>
        ) : null}
        <div className="ii1-phone-top__actions" ref={phoneMenuRef}>
          {!phoneTopProfile ? (
            phonePreview && onPhoneTabSelect ? (
              <button
                type="button"
                className="ii1-phone-top__btn"
                aria-label="Create"
                onClick={() => onPhoneTabSelect("create")}
              >
                {ICONS.create}
              </button>
            ) : (
              <button
                type="button"
                className="ii1-phone-top__btn"
                aria-label="Create"
                onClick={() => openPhoneStackRoom("create")}
              >
                {ICONS.create}
              </button>
            )
          ) : null}
          {hamburgerToSettings ? (
            <button
              type="button"
              className={`ii1-phone-top__btn${menuOpen ? " is-open" : ""}`}
              aria-label="Settings and activity"
              aria-expanded={menuOpen}
              aria-controls={`${menuId}-phone`}
              onClick={openOverflowMenu}
            >
              <HamburgerIcon />
            </button>
          ) : (
            <button
              type="button"
              className={`ii1-phone-top__btn${menuOpen ? " is-open" : ""}`}
              aria-label="Menu"
              aria-expanded={menuOpen}
              onClick={openOverflowMenu}
            >
              <HamburgerIcon />
            </button>
          )}
          {menuOpen ? (
            <MenuPanel
              menuId={`${menuId}-phone`}
              signedIn={signedIn}
              pathname={pathname}
              onClose={() => setMenuOpen(false)}
              onSignOut={() => void signOut()}
              profileFirst={hamburgerToSettings}
            />
          ) : null}
        </div>
      </header>

      <div className="ii1-app__body">{children}</div>
      </div>

      {peek ? (
        <div
          ref={pagerPeekRef}
          className="ii1-phone-pager-peek"
          style={peekStyle}
          aria-hidden
        >
          <div className="ii1-phone-pager-peek__fallback">
            <p className="ii1-phone-pager-peek__label">{peek.label}</p>
          </div>
        </div>
      ) : null}

      {/* iPhone bottom tab bar: stationary fixed chrome (not a draggable dock) */}
      <nav
        className="ii1-phone-tabs"
        aria-label="II.I tabs"
        hidden={Boolean(
          pathname?.startsWith("/m/") ||
            pathname?.startsWith("/explore/create") ||
            pathname?.startsWith("/portfolio/post"),
        )}
      >
        {PHONE_TABS.map((tab) => (
          <Link
            key={tab.id}
            href={phoneTabShellHref(tab.id)}
            prefetch={false}
            className={`ii1-phone-tabs__item${resolved === tab.id ? " is-active" : ""}${
              tab.id === "profile" && viewerAvatarUrl ? " ii1-phone-tabs__item--avatar" : ""
            }`}
            aria-label={tab.label}
            aria-current={resolved === tab.id ? "page" : undefined}
            onClick={(e) => {
              if (phonePreview && onPhoneTabSelect) {
                e.preventDefault();
                onPhoneTabSelect(tab.id);
                return;
              }
              if (resolved === tab.id) {
                e.preventDefault();
                return;
              }
              // Nested / non-pager: full hard hop. Pager roots: Line dock switch.
              if (shouldHardNavIi1PhoneTab(pathname, tab.href)) {
                onHardNavClick(tab.href, e);
                return;
              }
              e.preventDefault();
              switchPhonePagerTab(tab.id);
            }}
          >
            {tab.id === "profile" && viewerAvatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={viewerAvatarUrl} alt="" className="ii1-phone-tabs__avatar" />
            ) : (
              tab.icon
            )}
          </Link>
        ))}
      </nav>
    </div>
  );
}
