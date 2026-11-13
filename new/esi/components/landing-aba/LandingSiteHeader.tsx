"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DoudHeaderLogo, MarketingHeaderLogo } from "@/components/brand/MarketingHeaderLogo";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import {
  ConnectMenuGlyph,
  type ConnectMenuGlyphId,
} from "@/components/nav/ConnectMenuGlyphs";
import { ESI_DOUD_IT_HREF } from "@/lib/config/public-hosts";
import {
  ESI_CONNECT_NAV_LINKS,
  ESI_PRODUCT_NAV_LINKS,
  PUBLIC_CONNECT_NAV_LINKS,
  PUBLIC_PRODUCT_NAV_LINKS,
  type PublicConnectLinkId,
} from "@/lib/nav/public-site-menu";

type SheetConnectLink = {
  id: string;
  label: string;
  href: string;
  handle?: string;
};

type SheetProductLink = {
  label: string;
  href: string;
};

const CONNECT_GLYPH_IDS: Partial<Record<PublicConnectLinkId, ConnectMenuGlyphId>> = {
  instagram: "instagram",
  x: "x",
  douding: "douding",
  douds: "douds",
};

/**
 * Marketing bar: centered Menu, Meet Doud, and the host action.
 * ESI keeps the ESI mark. Doud uses the mascot image, with no circle.
 * Phone keeps the action only. Meet Doud stays in the bar on wider screens.
 */
export function LandingSiteHeader({
  hideAuthCtas = false,
  chrome = "esi",
}: {
  hideAuthCtas?: boolean;
  /** wedoudin.com is Doud. esixvv.com is ESI. */
  chrome?: "esi" | "doud";
}) {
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

  const doud = chrome === "doud";
  const connectLinks: SheetConnectLink[] = doud
    ? PUBLIC_CONNECT_NAV_LINKS.flatMap((link) => {
        if (link.id === "douding" || link.id === "douds") return [];
        if (hideAuthCtas && link.id === "sign-in") return [];
        if (!("href" in link)) return [];
        return [
          {
            id: link.id,
            label: link.label,
            href: link.href,
            handle: "handle" in link ? link.handle : undefined,
          },
        ];
      })
    : ESI_CONNECT_NAV_LINKS.filter((link) => (hideAuthCtas ? link.id !== "sign-in" : true)).map(
        (link) => ({
          id: link.id,
          label: link.label,
          href: link.href,
          handle: "handle" in link ? link.handle : undefined,
        }),
      );
  const productLinks: readonly SheetProductLink[] = doud ? PUBLIC_PRODUCT_NAV_LINKS : ESI_PRODUCT_NAV_LINKS;

  const renderConnectLinkContent = (link: { id: string; label: string; handle?: string }) => {
    const glyphId = CONNECT_GLYPH_IDS[link.id as PublicConnectLinkId];
    return (
      <>
        {glyphId ? (
          <span className="esi-site-sheet__connect-icon" aria-hidden>
            <ConnectMenuGlyph id={glyphId} />
          </span>
        ) : null}
        {link.handle ? `@${link.handle}` : link.label}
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

              <div className="esi-site-sheet__cols esi-site-sheet__cols--product-only">
                <nav className="esi-site-sheet__col" aria-label="Product">
                  <p className="esi-site-sheet__kicker">Product</p>
                  <ul className="esi-site-sheet__list">
                    {productLinks.map((link) => (
                      <li key={link.href}>
                        {link.href.startsWith("http") ? (
                          <a href={link.href} className="esi-site-sheet__link" onClick={closeMenu}>
                            {link.label}
                          </a>
                        ) : (
                          <Link href={link.href} className="esi-site-sheet__link" onClick={closeMenu}>
                            {link.label}
                          </Link>
                        )}
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>

              <div className="esi-site-sheet__foot">
                <nav className="esi-site-sheet__connect" aria-label="Connect">
                  <p className="esi-site-sheet__kicker">Connect</p>
                  <ul className="esi-site-sheet__connect-list">
                    {connectLinks.map((link) => {
                      const key = `${link.id}-${link.href}`;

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

                      if (link.id === "iii" || link.id === "vault") {
                        return (
                          <li key={key}>
                            <a href={link.href} className="esi-site-sheet__connect-link" onClick={closeMenu}>
                              {link.label}
                            </a>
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
        {doud ? <DoudHeaderLogo /> : <MarketingHeaderLogo />}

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
          {doud ? (
            <Link href="/time-travel/play" className="esi-site-bar__download">
              doud
            </Link>
          ) : (
            <a href={ESI_DOUD_IT_HREF} className="esi-site-bar__download">
              Doud it
            </a>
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
