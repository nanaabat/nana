"use client";

/**
 * Landing nav: Sign in / Begin when logged out; account label + Open app when session exists.
 * Session comes from LandingMeProvider (single /api/me fetch for the page).
 */

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { useLandingMe } from "@/components/landing/LandingMeProvider";

export function LandingHeader() {
  const { me } = useLandingMe();

  const navLink =
    "text-sm text-[var(--esi-text-muted)] transition-colors hover:text-[var(--esi-text)]";

  if (me) {
    const label =
      me.displayName?.trim() ||
      me.ownerHandle?.trim() ||
      me.email?.split("@")[0] ||
      "Account";
    return (
      <nav className="esi-landing__nav flex items-center gap-6">
        <Link href="#story-memory" className={navLink}>
          Flow
        </Link>
        <Link href="#desktop" className={navLink}>
          Desktop
        </Link>
        <Link href="#workspace" className={navLink}>
          UI
        </Link>
        <Link href="#pricing" className={navLink}>
          Pricing
        </Link>
        <Link
          href="/dashboard"
          className="max-w-[10rem] truncate text-sm font-medium text-[var(--esi-text)] hover:underline"
          title={me.email || label}
        >
          {label}
        </Link>
        <Link href="/dashboard">
          <Button variant="primary" className="rounded-full px-6 py-3 text-base font-semibold">
            Open app
          </Button>
        </Link>
      </nav>
    );
  }

  return (
    <nav className="esi-landing__nav flex items-center gap-6">
      <Link href="#story-memory" className={navLink}>
        Flow
      </Link>
      <Link href="#desktop" className={navLink}>
        Desktop
      </Link>
      <Link href="#workspace" className={navLink}>
        UI
      </Link>
      <Link href="#pricing" className={navLink}>
        Pricing
      </Link>
      <Link href="/login" className={navLink}>
        Sign in
      </Link>
      <Link href="/login">
        <Button variant="primary" className="rounded-full px-6 py-3 text-base font-semibold">
          Begin
        </Button>
      </Link>
    </nav>
  );
}
