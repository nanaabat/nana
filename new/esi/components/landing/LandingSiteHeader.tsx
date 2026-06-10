"use client";

import Link from "next/link";
import { EsiLogo } from "@/components/brand/EsiLogo";
import { ESI_DESK } from "@/lib/copy/brand";
import { landing } from "@/components/landing/landing-content";
import { useLandingMe } from "@/components/landing/LandingMeProvider";

const navLinks = [
  { label: "Flow", href: "#story-memory" },
  { label: ESI_DESK, href: "#desktop" },
  { label: "Chronicle", href: "#workspace" },
] as const;

/**
 * Landing title bar — logo + one flat nav row (all links share baseline & style).
 */
export function LandingSiteHeader() {
  const { me, ready } = useLandingMe();

  const accountLabel =
    me?.displayName?.trim() ||
    me?.ownerHandle?.trim() ||
    me?.email?.split("@")[0] ||
    "Account";

  return (
    <header className="esi-landing__header">
      <div className="esi-landing__header-inner">
        <Link
          href="/"
          className="esi-landing__logo-link rounded-md outline-none focus-visible:ring-2 focus-visible:ring-white/25 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--esi-bg)]"
        >
          <EsiLogo />
        </Link>

        <nav className="esi-landing__header-nav" aria-label="Site">
          <ul className="esi-landing__header-links">
            {navLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="esi-landing__header-link">
                  {link.label}
                </Link>
              </li>
            ))}

            {me ? (
              <>
                <li className="esi-landing__header-links-item--account">
                  <Link
                    href="/dashboard"
                    className="esi-landing__header-link esi-landing__header-link--account"
                    title={me.email || accountLabel}
                  >
                    {accountLabel}
                  </Link>
                </li>
                <li>
                  <Link
                    href="/dashboard"
                    className="esi-landing__header-link esi-landing__header-link--emphasis"
                  >
                    {landing.hero.ctaSignedIn}
                  </Link>
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link href="/login" className="esi-landing__header-link">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="esi-landing__header-link esi-landing__header-link--emphasis">
                    {landing.hero.cta}
                  </Link>
                </li>
              </>
            )}
          </ul>
        </nav>
      </div>
      {!ready ? <span className="sr-only" aria-live="polite">Checking session…</span> : null}
    </header>
  );
}
