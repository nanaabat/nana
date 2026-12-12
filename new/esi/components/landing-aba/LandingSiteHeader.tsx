"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MarketingHeaderLogo } from "@/components/brand/MarketingHeaderLogo";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { ConnectMenuGlyph } from "@/components/nav/ConnectMenuGlyphs";
import { InviteFriend } from "@/components/site/InviteFriend";
import { DOUD_PUBLIC_ORIGIN } from "@/lib/doud/public-site";
import { ESI_II1_WEB_URL } from "@/lib/config/public-hosts";
import { DOUD_CONNECT_HANDLE, doudVaultConnectProfileHref } from "@/lib/nav/marketing-connect-href";
import { DOUD_INSTAGRAM_HREF, DOUD_X_HREF, ESI_CONNECT_NAV_LINKS } from "@/lib/nav/public-site-menu";
import { ESI_OS_NAV, type LandingVoice } from "@/lib/copy/physical-os";

const PRODUCT_LINKS = [
  { label: "Home", href: "/" },
  { label: "Sneak Peek", href: "/sneak-peek" },
  { label: "Doud't Click", href: "/time-travel/play" },
  { label: "Becoming Doud", href: "/becoming-doud" },
  { label: "Doud Campus", href: "/joindoudcampus", note: "for students" },
  { label: "Meet Doud", href: "/meet-doud", note: "book a time" },
  { label: "Join Douds", href: "/waitlist" },
] as const;

const CONNECT_LINKS = [
  {
    label: "Instagram",
    href: DOUD_INSTAGRAM_HREF,
    display: "@wedoudin",
    glyph: "instagram" as const,
    external: true,
  },
  {
    label: "X",
    href: DOUD_X_HREF,
    display: "@wedoudin",
    glyph: "x" as const,
    external: true,
  },
  {
    label: "II.I",
    href: `${ESI_II1_WEB_URL}/u/${DOUD_CONNECT_HANDLE}`,
    display: "@doud",
    glyph: "douding" as const,
    external: true,
  },
  {
    label: "Vault",
    href: doudVaultConnectProfileHref(),
    display: "@doud",
    glyph: "douds" as const,
    external: true,
  },
  { label: "Doud", href: DOUD_PUBLIC_ORIGIN },
  { label: "Sign in", href: "/login" },
] as const;

/**
 * Marketing bar: centered Menu, Meet Doud, and the host action.
 * The logo follows the host: mascot on wedoudin.com, ESI mark on esixvv.com.
 * Phone keeps the action only. Meet Doud stays in the bar on wider screens.
 */
export function LandingSiteHeader({
  hideAuthCtas: _hideAuthCtas = false,
  chrome: _chrome = "esi",
  voice = "doud",
}: {
  hideAuthCtas?: boolean;
  /** Kept so older call sites still compile. The menu is the same on every host. */
  chrome?: "esi" | "doud";
  /** esixvv.com uses the Esi menu. Other hosts keep the Doud menu. */
  voice?: LandingVoice;
} = {}) {
  const esi = voice === "esi-os";
  const productLinks = esi ? ESI_OS_NAV : PRODUCT_LINKS;
  const connectLinks = esi
    ? ESI_CONNECT_NAV_LINKS.map((link) => ({
        label: link.label,
        href: link.href,
        display: link.display,
        glyph: link.glyph,
        external: link.href.startsWith("http"),
      }))
    : CONNECT_LINKS;
  const { ready } = useLandingMe();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const menuId = useId();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, closeMenu]);

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [menuOpen]);

  const sheet =
    menuOpen && mounted
      ? createPortal(
          <div className="esi-site-sheet-root">
            <button
              type="button"
              className="esi-site-sheet-backdrop"
              aria-label="Close menu"
              tabIndex={-1}
              onClick={closeMenu}
            />
            <div
              id={menuId}
              className="esi-site-sheet"
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
            >
              <div className="esi-site-sheet__top">
                <button
                  ref={closeButtonRef}
                  type="button"
                  className="esi-site-sheet__close"
                  aria-label="Close menu"
                  onClick={closeMenu}
                >
                  <span className="esi-site-sheet__close-x" aria-hidden>
                    ×
                  </span>
                </button>
              </div>

              <div className="esi-site-sheet__cols esi-site-sheet__cols--product-only">
                <nav className="esi-site-sheet__col" aria-label="Product">
                  <p className="esi-site-sheet__kicker">Product</p>
                  <ul className="esi-site-sheet__list">
                    {productLinks.map((link) => (
                      <li key={link.label}>
                        <Link href={link.href} className="esi-site-sheet__link" onClick={closeMenu}>
                          <span>{link.label}</span>
                          {"note" in link && link.note ? (
                            <small className="esi-site-sheet__note">{link.note}</small>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>

              <div className="esi-site-sheet__foot">
                <nav className="esi-site-sheet__connect" aria-label="Connect">
                  <p className="esi-site-sheet__kicker">Connect</p>
                  <ul className="esi-site-sheet__connect-list">
                    {connectLinks.map((link) => (
                      <li key={link.label}>
                        {"external" in link && link.external ? (
                          <a
                            href={link.href}
                            className="esi-site-sheet__connect-link"
                            aria-label={`${link.label} ${link.display}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={closeMenu}
                          >
                            {"glyph" in link && link.glyph ? (
                              <span className="esi-site-sheet__connect-icon" aria-hidden>
                                <ConnectMenuGlyph id={link.glyph} />
                              </span>
                            ) : null}
                            {link.display}
                          </a>
                        ) : (
                          <Link href={link.href} className="esi-site-sheet__connect-link" onClick={closeMenu}>
                            {link.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>

              <div className="esi-site-sheet__foot esi-site-sheet__phone-auth">
                <Link href="/login" className="esi-site-sheet__connect-link" onClick={closeMenu}>
                  Log in
                </Link>
                <InviteFriend
                  className="esi-site-sheet__connect-link"
                  subject={esi ? "Esi" : undefined}
                  body={esi ? "Esi is the operating system for physical systems. https://esixvv.com/" : undefined}
                  url={esi ? "https://esixvv.com/" : undefined}
                />
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <header className="esi-landing__header esi-site-bar">
      <div className="esi-site-bar__inner esi-site-bar__inner--menu-only">
        <MarketingHeaderLogo aria-label={esi ? "Esi" : "Doud"} includeDoudMark={!esi} />

        <button
          ref={menuButtonRef}
          type="button"
          className="esi-site-bar__menu"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          onClick={() => setMenuOpen(true)}
        >
          <span className="esi-site-bar__menu-icon" aria-hidden>
            <span />
            <span />
            <span />
          </span>
          <span className="esi-site-bar__menu-label">Menu</span>
        </button>

        <div className="esi-site-bar__actions">
          <Link href="/login" className="esi-site-bar__demo esi-site-bar__session">
            Log in
          </Link>
          {esi ? (
            <InviteFriend
              subject="Esi"
              body="Esi is the operating system for physical systems. https://esixvv.com/"
              url="https://esixvv.com/"
            />
          ) : (
            <InviteFriend />
          )}
        </div>
      </div>
      {sheet}
      {!ready ? (
        <span className="sr-only" aria-live="polite">
          Checking session…
        </span>
      ) : null}
    </header>
  );
}
