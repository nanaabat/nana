"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MarketingHeaderLogo } from "@/components/brand/MarketingHeaderLogo";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import {
  DOUD_INSTAGRAM_HREF,
  DOUD_X_HREF,
  PUBLIC_CONNECT_NAV_LINKS,
  PUBLIC_PRODUCT_NAV_LINKS,
} from "@/lib/nav/public-site-menu";

function InstagramGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3Zm9 1.8h-9A2.7 2.7 0 0 0 4.8 7.5v9a2.7 2.7 0 0 0 2.7 2.7h9a2.7 2.7 0 0 0 2.7-2.7v-9a2.7 2.7 0 0 0-2.7-2.7ZM12 8.1A3.9 3.9 0 1 1 8.1 12 3.9 3.9 0 0 1 12 8.1Zm0 1.8A2.1 2.1 0 1 0 14.1 12 2.1 2.1 0 0 0 12 9.9Zm4.35-3.15a1.05 1.05 0 1 1-1.05 1.05 1.05 1.05 0 0 1 1.05-1.05Z"
      />
    </svg>
  );
}

function XGlyph() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M14.7 10.35 21.85 2h-2.16l-6.2 7.08L8.55 2H2.2l7.5 10.95L2.2 22h2.16l6.55-7.48L15.45 22h6.35l-7.1-11.65Zm-2.32 2.66-.76-1.09-6.05-8.66h2.6l4.87 6.97.76 1.09 6.35 9.1h-2.6l-5.17-7.41Z"
      />
    </svg>
  );
}

/**
 * Marketing bar: mark-only logo, centered Menu.
 * Menu opens a content-sized card (product links + connect).
 */
export function LandingSiteHeader({ hideAuthCtas = false }: { hideAuthCtas?: boolean }) {
  const { me, ready } = useLandingMe();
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
    if (hideAuthCtas && link.label === "Sign in") return false;
    return true;
  });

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

              <div className="esi-site-sheet__foot">
                <nav className="esi-site-sheet__connect" aria-label="Connect">
                  <p className="esi-site-sheet__kicker">Connect</p>
                  <ul className="esi-site-sheet__connect-list">
                    {connectLinks.map((link) => (
                      <li key={`${link.label}-${link.href}`}>
                        {link.external ? (
                          <a
                            href={link.href}
                            className="esi-site-sheet__connect-link"
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={closeMenu}
                          >
                            {link.label === "Instagram" ? (
                              <span className="esi-site-sheet__connect-icon" aria-hidden>
                                <InstagramGlyph />
                              </span>
                            ) : null}
                            {link.label === "X" ? (
                              <span className="esi-site-sheet__connect-icon" aria-hidden>
                                <XGlyph />
                              </span>
                            ) : null}
                            @wedoudin
                          </a>
                        ) : link.label === "Sign in" && me ? (
                          <Link
                            href="/workspace"
                            className="esi-site-sheet__connect-link"
                            onClick={closeMenu}
                          >
                            {accountLabel}
                          </Link>
                        ) : (
                          <Link
                            href={link.href}
                            className="esi-site-sheet__connect-link"
                            onClick={closeMenu}
                          >
                            {link.label}
                          </Link>
                        )}
                      </li>
                    ))}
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
