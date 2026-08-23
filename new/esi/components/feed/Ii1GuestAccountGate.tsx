"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

/** Guests can look at a few moments, then must sign in (Instagram-style). */
const SHOW_AFTER_MS = 4500;
const LOOK_COUNT_KEY = "esi_ii1_guest_look_count";
const MAX_FREE_LOOKS = 1;

type Props = {
  signedIn: boolean;
  /** Path to return to after Sign in / Sign up, usually `/m/{id}`. */
  nextPath: string;
};

/**
 * Shared post stays open briefly for guests, then asks for an account.
 * No permanent "keep looking" skip: full experience needs Sign in / Sign up.
 * Love, comment, Fork, and follow still require an account immediately.
 */
export function Ii1GuestAccountGate({ signedIn, nextPath }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (signedIn) {
      setOpen(false);
      return;
    }
    if (typeof window === "undefined") return;
    const t = window.setTimeout(() => setOpen(true), SHOW_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [signedIn, nextPath]);

  if (signedIn || !open) return null;

  function dismissOnce() {
    try {
      const n = Number(sessionStorage.getItem(LOOK_COUNT_KEY) || "0");
      if (n >= MAX_FREE_LOOKS) return;
      sessionStorage.setItem(LOOK_COUNT_KEY, String(n + 1));
      setOpen(false);
      window.setTimeout(() => setOpen(true), SHOW_AFTER_MS);
    } catch {
      /* private mode: cannot dismiss */
    }
  }

  let canDismiss = false;
  try {
    canDismiss = Number(sessionStorage.getItem(LOOK_COUNT_KEY) || "0") < MAX_FREE_LOOKS;
  } catch {
    canDismiss = false;
  }

  const signInHref = ii1WelcomeHref({ tab: "signin", next: nextPath });
  const signUpHref = ii1WelcomeHref({ tab: "signup", next: nextPath });

  return (
    <div className="ii1-guest-gate" role="dialog" aria-labelledby="ii1-guest-gate-title">
      <div className="ii1-guest-gate__card">
        <p id="ii1-guest-gate-title" className="ii1-guest-gate__title">
          Keep going on II.I
        </p>
        <p className="ii1-guest-gate__lede">
          Sign in or Sign up to love, comment, Fork, and keep scrolling.
        </p>
        <div className="ii1-guest-gate__actions">
          <Link href={signUpHref} className="ii1-guest-gate__btn ii1-guest-gate__btn--primary">
            Sign up
          </Link>
          <Link href={signInHref} className="ii1-guest-gate__btn">
            Sign in
          </Link>
        </div>
        {canDismiss ? (
          <button type="button" className="ii1-guest-gate__look" onClick={dismissOnce}>
            Look a little more
          </button>
        ) : null}
      </div>
    </div>
  );
}
