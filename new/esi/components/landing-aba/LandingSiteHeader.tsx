"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { EsiHomeLink } from "@/components/brand/EsiHomeLink";
import { landing } from "@/components/landing-aba/landing-content";
import { useLandingMe } from "@/components/landing-aba/LandingMeProvider";
import { SiteNavProductMenu } from "@/components/site/SiteNavProductMenu";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";
import { CONTACT_SALES_HREF, ESI_DESK_INSTALLER_HREF, primaryNavLinks } from "@/lib/nav/site-nav";

/**
 * Landing title bar — Product flyout + Pricing / Resources; menu drawer on phone & iPad.
 */
export function LandingSiteHeader() {
  const { me, ready } = useLandingMe();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();

  const accountLabel =
    me?.displayName?.trim() ||
    me?.ownerHandle?.trim() ||
    me?.email?.split("@")[0] ||
    "Account";

  const closeMenu = useCallback(() => setMenuOpen(false), []);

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
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [menuOpen]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const onChange = () => closeMenu();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [closeMenu]);

  const desktopAuthLinks = me ? (
    <>
      <li className="esi-landing__header-links-item--account">
        <Link
          href="/dashboard"
          className="esi-landing__header-link esi-landing__header-link--account"
          title={me.email || accountLabel}
          onClick={closeMenu}
        >
          {accountLabel}
        </Link>
      </li>
      <li>
        <Link
          href="/studio"
          className="esi-landing__header-link esi-landing__header-link--emphasis"
          onClick={closeMenu}
        >
          {landing.hero.ctaSignedIn}
        </Link>
      </li>
      <li>
        <a
          href={ESI_DESK_INSTALLER_HREF}
          className="esi-landing__header-link esi-landing__header-link--download"
          download
          onClick={closeMenu}
        >
          Download
        </a>
      </li>
    </>
  ) : (
    <>
      <li className="esi-landing__header-links-item--signin">
        <Link href="/login" className="esi-landing__header-link" onClick={closeMenu}>
          Sign in
        </Link>
      </li>
      <li>
        <Link
          href={CONTACT_SALES_HREF}
          className="esi-landing__header-link esi-landing__header-link--outline"
          onClick={closeMenu}
        >
          Contact sales
        </Link>
      </li>
      <li>
        <Link
          href={BEGIN_PATH}
          className="esi-landing__header-link esi-landing__header-link--emphasis"
          onClick={closeMenu}
        >
          {landing.hero.cta}
        </Link>
      </li>
      <li>
        <a
          href={ESI_DESK_INSTALLER_HREF}
          className="esi-landing__header-link esi-landing__header-link--download"
          download
          onClick={closeMenu}
        >
          Download
        </a>
      </li>
    </>
  );

  const compactAuthLinks = me ? (
    <>
      <li className="esi-landing__header-links-item--account">
        <Link
          href="/dashboard"
          className="esi-landing__header-link esi-landing__header-link--account"
          title={me.email || accountLabel}
          onClick={closeMenu}
        >
          {accountLabel}
        </Link>
      </li>
      <li>
        <Link
          href="/studio"
          className="esi-landing__header-link esi-landing__header-link--emphasis"
          onClick={closeMenu}
        >
          {landing.hero.ctaSignedIn}
        </Link>
      </li>
      <li>
        <a
          href={ESI_DESK_INSTALLER_HREF}
          className="esi-landing__header-link esi-landing__header-link--download"
          download
          onClick={closeMenu}
        >
          Download
        </a>
      </li>
    </>
  ) : (
    <>
      <li className="esi-landing__header-links-item--signin">
        <Link href="/login" className="esi-landing__header-link" onClick={closeMenu}>
          Sign in
        </Link>
      </li>
      <li>
        <a
          href={ESI_DESK_INSTALLER_HREF}
          className="esi-landing__header-link esi-landing__header-link--download"
          download
          onClick={closeMenu}
        >
          Download
        </a>
      </li>
    </>
  );

  const primaryLinks = primaryNavLinks.map((link) => (
    <li key={link.href}>
      <Link href={link.href} className="esi-landing__header-link" onClick={closeMenu}>
        {link.label}
      </Link>
    </li>
  ));

  return (
    <header className="esi-landing__header">
      <div className="esi-landing__header-inner">
        <EsiHomeLink
          className="esi-landing__logo-link rounded-md outline-none focus-visible:ring-2 focus-visible:ring-black/20 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--esi-bg)]"
        >
          <EsiLogo />
        </EsiHomeLink>

        <nav className="esi-landing__header-nav" aria-label="Site">
          {menuOpen ? (
            <button
              type="button"
              className="esi-landing__header-backdrop"
              aria-label="Close menu"
              tabIndex={-1}
              onClick={closeMenu}
            />
          ) : null}

          <ul className="esi-landing__header-links esi-landing__header-links--cta">{compactAuthLinks}</ul>

          <button
            type="button"
            className="esi-landing__header-menu"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="esi-landing__header-menu-icon" aria-hidden />
            <span className="esi-landing__header-menu-label">{menuOpen ? "Close" : "Menu"}</span>
          </button>

          <div
            id={menuId}
            className={`esi-landing__header-drawer${menuOpen ? " is-open" : ""}`}
            hidden={!menuOpen}
          >
            <ul className="esi-landing__header-links esi-landing__header-links--drawer">
              <SiteNavProductMenu variant="drawer" onNavigate={closeMenu} />
              {primaryLinks}
              {desktopAuthLinks}
            </ul>
          </div>

          <ul className="esi-landing__header-links esi-landing__header-links--desktop">
            <SiteNavProductMenu variant="desktop" />
            {primaryLinks}
            {desktopAuthLinks}
          </ul>
        </nav>
      </div>
      {!ready ? <span className="sr-only" aria-live="polite">Checking session…</span> : null}
    </header>
  );
}
