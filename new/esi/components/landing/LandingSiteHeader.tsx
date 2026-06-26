"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { ESI_DESK } from "@/lib/copy/brand";
import { landing } from "@/components/landing/landing-content";
import { useLandingMe } from "@/components/landing/LandingMeProvider";

const navLinks = [
  { label: "Flow", href: "#story-inherit" },
  { label: ESI_DESK, href: "#desktop" },
  { label: "Chronicle", href: "#workspace" },
  { label: "Join us", href: "/join" },
] as const;

/**
 * Landing title bar — full nav on wide screens; menu drawer on phone & iPad.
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

  const authLinks = me ? (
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
      {me.isAdmin ? (
        <li>
          <Link href="/admin" className="esi-landing__header-link" onClick={closeMenu}>
            Admin
          </Link>
        </li>
      ) : null}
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
          href="/pricing"
          className="esi-landing__header-link esi-landing__header-link--emphasis"
          onClick={closeMenu}
        >
          {landing.hero.cta}
        </Link>
      </li>
    </>
  );

  return (
    <header className="esi-landing__header">
      <div className="esi-landing__header-inner">
        <Link
          href="/"
          className="esi-landing__logo-link rounded-md outline-none focus-visible:ring-2 focus-visible:ring-black/20 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--esi-bg)]"
        >
          <EsiLogo />
        </Link>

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

          <ul className="esi-landing__header-links esi-landing__header-links--cta">{authLinks}</ul>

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
              {navLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="esi-landing__header-link" onClick={closeMenu}>
                    {link.label}
                  </Link>
                </li>
              ))}
              {authLinks}
            </ul>
          </div>

          <ul className="esi-landing__header-links esi-landing__header-links--desktop">
            {navLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="esi-landing__header-link">
                  {link.label}
                </Link>
              </li>
            ))}
            {authLinks}
          </ul>
        </nav>
      </div>
      {!ready ? <span className="sr-only" aria-live="polite">Checking session…</span> : null}
    </header>
  );
}
