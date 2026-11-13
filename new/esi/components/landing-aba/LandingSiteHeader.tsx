"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MarketingHeaderLogo } from "@/components/brand/MarketingHeaderLogo";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import {
  ConnectMenuGlyph,
  type ConnectMenuGlyphId,
} from "@/components/nav/ConnectMenuGlyphs";
import {
  isMarketingConnectExternalHref,
  marketingConnectProfileHref,
} from "@/lib/nav/marketing-connect-href";
import {
  PUBLIC_CONNECT_NAV_LINKS,
  PUBLIC_PRODUCT_NAV_LINKS,
  type PublicConnectLinkId,
  type PublicConnectNavLink,
} from "@/lib/nav/public-site-menu";

const CONNECT_GLYPH_IDS: Partial<Record<PublicConnectLinkId, ConnectMenuGlyphId>> = {
  instagram: "instagram",
  x: "x",
  douding: "douding",
  douds: "douds",
};

function connectLinkHref(link: PublicConnectNavLink, hasSession: boolean): string {
  if (link.id === "douding") return marketingConnectProfileHref("douding", hasSession);
  if (link.id === "douds") return marketingConnectProfileHref("douds", hasSession);
  if ("href" in link) return link.href;
  return "/";
}

function connectLinkLabel(link: PublicConnectNavLink): string {
  if ("handle" in link && link.handle) return `@${link.handle}`;
  return link.label;
}

function connectLinkAriaLabel(link: PublicConnectNavLink): string | undefined {
  if ("ariaLabel" in link && link.ariaLabel) return link.ariaLabel;
  return undefined;
}

/**
 * Marketing bar: mark-only logo, centered Menu, Meet Doud + Time Travel.
 * Phone keeps Time Travel only. Meet Doud stays in the bar on wider screens.
 * Menu opens a content-sized card (product links + connect).
 */
export function LandingSiteHeader({
  hideAuthCtas = false,
  doudSocialMenu = false,
}: {
  hideAuthCtas?: boolean;
  /** On wedoudin.com the three-line menu is Instagram and X @wedoudin. */
  doudSocialMenu?: boolean;
}) {
  const { me, ready } = useLandingMe();
  const hasSession = Boolean(me);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const menuId = useId();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const accountLabel =
    me?.displayName?.trim() ||
    me?.ownerHandle?.trim() ||
    me?.email?.split("@")[0] ||
    "Account";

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

  const connectLinks = PUBLIC_CONNECT_NAV_LINKS.filter((link) => {
    if (doudSocialMenu) return link.id === "instagram" || link.id === "x";
    if (hideAuthCtas && link.id === "sign-in") return false;
    return true;
  });

  const renderConnectLinkContent = (link: PublicConnectNavLink) => {
    const glyphId = CONNECT_GLYPH_IDS[link.id];
    return (
      <>
        {glyphId ? (
          <span className="esi-site-sheet__connect-icon" aria-hidden>
            <ConnectMenuGlyph id={glyphId} />
          </span>
        ) : null}
        {connectLinkLabel(link)}
      </>
    );
  };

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

              {doudSocialMenu ? null : (
              <div className="esi-site-sheet__cols esi-site-sheet__cols--product-only">
                <nav className="esi-site-sheet__col" aria-label="Product">
                  <p className="esi-site-sheet__kicker">Product</p>
                  <ul className="esi-site-sheet__list">
                    {PUBLIC_PRODUCT_NAV_LINKS.map((link) => (
                      <li key={link.href}>
                        <Link href={link.href} className="esi-site-sheet__link" onClick={closeMenu}>
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>
              )}

              <div className="esi-site-sheet__foot">
                <nav className="esi-site-sheet__connect" aria-label="Connect">
                  <p className="esi-site-sheet__kicker">Connect</p>
                  <ul className="esi-site-sheet__connect-list">
                    {connectLinks.map((link) => {
                      const key =
                        link.id === "douding" || link.id === "douds"
                          ? `${link.id}-${link.handle}`
                          : `${link.id}-${"href" in link ? link.href : link.label}`;

                      if (link.id === "sign-in" && me) {
                        return (
                          <li key={key}>
                            <Link
                              href="/workspace"
                              className="esi-site-sheet__connect-link"
                              onClick={closeMenu}
                            >
                              {accountLabel}
                            </Link>
                          </li>
                        );
                      }

                      if (link.id === "instagram" || link.id === "x") {
                        return (
                          <li key={key}>
                            <a
                              href={link.href}
                              className="esi-site-sheet__connect-link"
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={closeMenu}
                            >
                              {renderConnectLinkContent(link)}
                            </a>
                          </li>
                        );
                      }

                      if (link.id === "douding" || link.id === "douds") {
                        const href = connectLinkHref(link, hasSession);
                        const external = isMarketingConnectExternalHref(href);
                        const ariaLabel = connectLinkAriaLabel(link);
                        return (
                          <li key={key}>
                            {external ? (
                              <a
                                href={href}
                                className="esi-site-sheet__connect-link"
                                aria-label={ariaLabel}
                                rel="noopener noreferrer"
                                onClick={closeMenu}
                              >
                                {renderConnectLinkContent(link)}
                              </a>
                            ) : (
                              <Link
                                href={href}
                                className="esi-site-sheet__connect-link"
                                aria-label={ariaLabel}
                                onClick={closeMenu}
                              >
                                {renderConnectLinkContent(link)}
                              </Link>
                            )}
                          </li>
                        );
                      }

                      if (link.id === "contact" || link.id === "sign-in") {
                        return (
                          <li key={key}>
                            <Link
                              href={link.href}
                              className="esi-site-sheet__connect-link"
                              onClick={closeMenu}
                            >
                              {link.label}
                            </Link>
                          </li>
                        );
                      }

                      return null;
                    })}
                  </ul>
                </nav>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <header className="esi-landing__header esi-site-bar">
      <div className="esi-site-bar__inner esi-site-bar__inner--menu-only">
        <MarketingHeaderLogo />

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
          <Link href="/meet-doud" className="esi-site-bar__demo">
            Meet Doud
          </Link>
          <Link href="/time-travel/play" className="esi-site-bar__download">
            Time Travel
          </Link>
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
