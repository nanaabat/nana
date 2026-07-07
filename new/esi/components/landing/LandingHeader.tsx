"use client";

/**
 * Landing nav: Sign in / Begin when logged out; account label + Open app when session exists.
 * `initialMe` from the server avoids a flash; client refetch keeps it in sync after login.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import type { NavUserPayload } from "@/lib/auth/nav-user";
import { BEGIN_PATH } from "@/lib/auth/returning-visitor";

export function LandingHeader({ initialMe }: { initialMe: NavUserPayload | null }) {
  const [me, setMe] = useState<NavUserPayload | null>(initialMe);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        setMe(data);
      })
      .catch(() => {
        if (!cancelled) setMe(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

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
        <Link href="#pillars" className={navLink}>
          Flow
        </Link>
        <Link href="#desktop" className={navLink}>
          Desktop
        </Link>
        <Link href="#workspace" className={navLink}>
          UI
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
      <Link href="#pillars" className={navLink}>
        Flow
      </Link>
      <Link href="#desktop" className={navLink}>
        Desktop
      </Link>
      <Link href="#workspace" className={navLink}>
        UI
      </Link>
      <Link href="/login" className={navLink}>
        Sign in
      </Link>
      <Link href={BEGIN_PATH}>
        <Button variant="primary" className="rounded-full px-6 py-3 text-base font-semibold">
          Begin
        </Button>
      </Link>
    </nav>
  );
}
