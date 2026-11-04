"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { ESI_MARKETING_LOGO_MARK_SIZE } from "@/components/brand/MarketingHeaderLogo";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";
import { BECOME_A_DOUD_PATH, TAKE_BACK_YOUR_TIME_PATH } from "@/lib/nav/marketing-signup";
import { FOUNDER_STORY_HREF } from "@/lib/careers/careers-content";
import { CONTACT_SALES_HREF } from "@/lib/nav/site-nav";

const PRODUCT_LINKS = [
  { label: "Home", href: "/" },
  { label: "Take back your time", href: TAKE_BACK_YOUR_TIME_PATH },
  { label: "Developers", href: "/docs" },
  { label: "Enterprise", href: "/enterprise" },
  { label: "About", href: FOUNDER_STORY_HREF },
] as const;

/** Laptop / desktop only: the mark expands to "mark + Esi" on click. */
const LOGO_EXPAND_QUERY = "(min-width: 721px) and (hover: hover) and (pointer: fine)";
const LOGO_COLLAPSE_SCROLL_PX = 4;

/**
 * Marketing bar: mark-only logo, centered Menu, Meet Doud + Time Travel.
 * Phone keeps Time Travel only. Meet Doud stays in the menu and hero.
 * Menu opens a content-sized card (product, explore Esi, contact, FAQ, changelog).
 */
export function LandingSiteHeader() {
  const { me, ready } = useLandingMe();
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoSpinning, setLogoSpinning] = useState(false);
  const [logoOpen, setLogoOpen] = useState(false);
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
    if (!logoOpen) return;
    const startY = window.scrollY;
    const mq = window.matchMedia(LOGO_EXPAND_QUERY);
    const collapse = () => setLogoOpen(false);
    const onScroll = () => {
      if (Math.abs(window.scrollY - startY) > LOGO_COLLAPSE_SCROLL_PX) collapse();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    mq.addEventListener("change", collapse);
    return () => {
      window.removeEventListener("scroll", onScroll);
      mq.removeEventListener("change", collapse);
    };
  }, [logoOpen]);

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

              <div className="esi-site-sheet__cols">
                <nav className="esi-site-sheet__col" aria-label="Product">
                  <p className="esi-site-sheet__kicker">Product</p>
                  <ul className="esi-site-sheet__list">
                    {PRODUCT_LINKS.map((link) => (
                      <li key={link.href}>
                        <Link href={link.href} className="esi-site-sheet__link" onClick={closeMenu}>
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>

                <nav className="esi-site-sheet__col" aria-label="Explore Esi">
                  <p className="esi-site-sheet__kicker">Doud</p>
                  <Link href={BECOME_A_DOUD_PATH} className="esi-site-sheet__link" onClick={closeMenu}>
                    Become a Doud
                  </Link>
                  <Link href="/meet-doud" className="esi-site-sheet__link" onClick={closeMenu}>
                    Meet Doud
                  </Link>
                </nav>
              </div>

              <div className="esi-site-sheet__foot">
                <div className="esi-site-sheet__social">
                  <p className="esi-site-sheet__kicker">Social media</p>
                  <div className="esi-site-sheet__social-row">
                    <Link href={CONTACT_SALES_HREF} onClick={closeMenu}>
                      Contact
                    </Link>
                    {me ? (
                      <Link href="/workspace" onClick={closeMenu}>
                        {accountLabel}
                      </Link>
                    ) : (
                      <Link href="/login" onClick={closeMenu}>
                        Sign in
                      </Link>
                    )}
                  </div>
                </div>
                <div className="esi-site-sheet__foot-end">
                  <Link href="/docs" onClick={closeMenu}>
                    FAQ
                  </Link>
                  <Link href="/changelog" onClick={closeMenu}>
                    Changelog
                  </Link>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <header className="esi-landing__header esi-site-bar">
      <div className="esi-site-bar__inner">
        <EsiHomeLink
          surface="marketing"
          className={`esi-site-bar__logo${logoSpinning ? " is-spinning" : ""}${
            logoOpen ? " is-open" : ""
          }`}
          aria-label="Esi"
          onClick={(e) => {
            if (!logoOpen && window.matchMedia(LOGO_EXPAND_QUERY).matches) {
              e.preventDefault();
              setLogoOpen(true);
              return;
            }
            const link = e.currentTarget;
            link.classList.add("is-spinning");
            setLogoSpinning(true);
            const path = window.location.pathname;
            if (path === "/" || path === "") return;
            e.preventDefault();
            let gone = false;
            const go = () => {
              if (gone) return;
              gone = true;
              window.location.assign("/");
            };
            link.addEventListener("animationend", go, { once: true });
            window.setTimeout(go, 700);
          }}
          onAnimationEnd={() => setLogoSpinning(false)}
        >
          <EsiLogo markOnly markSize={ESI_MARKETING_LOGO_MARK_SIZE} />
          <span className="esi-site-bar__logo-name" aria-hidden>
            Esi
          </span>
        </EsiHomeLink>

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
          <Link href={BEGIN_PATH} className="esi-site-bar__download">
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
