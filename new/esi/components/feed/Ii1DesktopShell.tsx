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
import { loadExploreTabFeed } from "@/lib/ii1/explore-tab-data";
import { pickOursDockFaces } from "@/lib/ii1/ours-dock-faces";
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
      <rect x="3.2" y="3.2" width="9.2" height="9.2" rx="2.2" stroke="currentColor" strokeWidth="2" />
      <rect x="12.4" y="4.4" width="7.6" height="7.6" rx="2" stroke="currentColor" strokeWidth="2" />
      <rect x="4.4" y="12.4" width="7.6" height="7.6" rx="2" stroke="currentColor" strokeWidth="2" />
      <circle cx="16.6" cy="16.6" r="3.7" stroke="currentColor" strokeWidth="2" />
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
        d="M12 3.1s-5.7 6.6-5.7 10.6a5.7 5.7 0 1 0 11.4 0C17.7 9.7 12 3.1 12 3.1Z"
        stroke="currentColor"
        strokeWidth="2.05"
        strokeLinejoin="round"
      />
    </svg>
  ),
  discover: (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 20.2 3.8 5.8h16.4L12 20.2Z"
        stroke="currentColor"
        strokeWidth="2.05"
        strokeLinejoin="round"
      />
      <path d="M12 8.2v5.4" stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" />
      <path d="M12 13.6 15.1 15.2" stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" />
      <circle cx="12" cy="13.6" r="1.05" fill="currentColor" />
    </svg>
  ),
  ours: (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="9.1" cy="12.2" r="5.15" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="14.9" cy="12.2" r="5.15" stroke="currentColor" strokeWidth="1.9" />
    </svg>
  ),
} as const;

/** Desktop left rail: phone-first order plus create/activity */
const DESKTOP_LINKS: { id: Ii1NavId; href: string; label: string; icon: ReactNode }[] = [
  { id: "home", href: "/explore", label: "Wine", icon: ICONS.home },
  { id: "profile", href: "/explore/profile", label: "Mine", icon: ICONS.profile },
  { id: "messages", href: "/explore/line", label: "Line", icon: ICONS.messages },
  { id: "search", href: "/explore/search", label: "Pine", icon: ICONS.ours },
  { id: "explore", href: "/explore/discover", label: "Dine", icon: ICONS.discover },
  { id: "create", href: "/explore/create", label: "Create", icon: ICONS.create },
  { id: "activity", href: "/explore/activity", label: "Activity", icon: ICONS.activity },
];

function OursVennMark({ faces }: { faces: string[] }) {
  const shown = faces.slice(0, 3);
  return (
    <span className="ii1-phone-tabs__ours" aria-hidden>
      {shown.length > 0 ? (
        shown.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={`${src}-${i}`} src={src} alt="" className="ii1-phone-tabs__ours-face" />
        ))
      ) : (
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
          <circle cx="9.1" cy="12.2" r="5.15" stroke="currentColor" strokeWidth="1.9" />
          <circle cx="14.9" cy="12.2" r="5.15" stroke="currentColor" strokeWidth="1.9" />
        </svg>
      )}
    </span>
  );
}

/** Phone bottom tabs: Wine, Mine, Line, Pine, Dine */
const PHONE_TAB_ICONS = {
  home: ICONS.home,
  profile: ICONS.profile,
  messages: ICONS.messages,
  search: ICONS.ours,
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
  const [oursFaces, setOursFaces] = useState<string[]>([]);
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
      let selfAvatar: string | null = null;
      try {
        const res = await fetch("/api/profile", { credentials: "include" });
        if (!cancelled) setSignedIn(res.ok);
        if (!res.ok) {
          if (!cancelled) {
            setViewerAvatarUrl(null);
            setViewerHandle(null);
          }
        } else {
          const data = (await res.json().catch(() => ({}))) as {
            public?: { avatarUrl?: string | null; handle?: string | null };
          };
          selfAvatar = sanitizeAvatarUrl(data.public?.avatarUrl ?? null);
          const handle =
            typeof data.public?.handle === "string" ? data.public.handle.replace(/^@/, "").trim() : "";
          if (!cancelled) {
            setViewerAvatarUrl(selfAvatar);
            setViewerHandle(handle || null);
          }
        }
      } catch {
        if (!cancelled) {
          setSignedIn(false);
          setViewerAvatarUrl(null);
          setViewerHandle(null);
        }
      }
      try {
        const feed = await loadExploreTabFeed();
        if (!cancelled) {
          setOursFaces(
            pickOursDockFaces(
              feed.map((item) => item.author?.avatarUrl),
              selfAvatar,
            ),
          );
        }
      } catch {
        if (!cancelled) setOursFaces([]);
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
  const onPublicRead =
    pathname === "/explore" ||
    pathname?.startsWith("/explore/discover") ||
    pathname === "/vault" ||
    pathname?.startsWith("/u/");
  const brandHref =
    signedIn === true || onPublicRead
      ? "/explore"
      : signedIn === false
        ? authEntryPathFromCookie("/explore")
        : "/explore";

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

      {/* Instagram-style overlay dock: compact pill, does not shrink on scroll */}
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
            }${tab.id === "search" ? " ii1-phone-tabs__item--ours" : ""}${
              tab.id === "messages" ? " ii1-phone-tabs__item--line" : ""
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
            <span className="ii1-phone-tabs__icon">
              {tab.id === "profile" && viewerAvatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={viewerAvatarUrl} alt="" className="ii1-phone-tabs__avatar" />
              ) : tab.id === "search" ? (
                <OursVennMark faces={oursFaces} />
              ) : (
                tab.icon
              )}
            </span>
            <span className="ii1-phone-tabs__label">{tab.label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
