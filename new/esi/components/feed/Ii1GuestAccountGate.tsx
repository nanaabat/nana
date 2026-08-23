"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

const KEEP_LOOKING_KEY = "esi_ii1_guest_keep_looking";
/** Let guests see the process filmstrip before the account prompt. */
const SHOW_AFTER_MS = 14000;

type Props = {
  signedIn: boolean;
  /** Path to return to after Sign in / Sign up, usually `/m/{id}`. */
  nextPath: string;
};

/**
 * Shared post stays open for guests. After they have looked, ask for an account.
 * Love, comment, Fork, and follow still require Sign in or Sign up immediately.
 */
export function Ii1GuestAccountGate({ signedIn, nextPath }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (signedIn) {
      setOpen(false);
      return;
    }
    if (typeof window === "undefined") return;
    try {
      if (sessionStorage.getItem(KEEP_LOOKING_KEY) === "1") return;
    } catch {
      /* private mode */
    }
    const t = window.setTimeout(() => setOpen(true), SHOW_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [signedIn, nextPath]);

  if (signedIn || !open) return null;

  function keepLooking() {
    try {
      sessionStorage.setItem(KEEP_LOOKING_KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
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
          Look freely. Sign in to love, comment, Fork, and follow.
        </p>
        <div className="ii1-guest-gate__actions">
          <Link href={signUpHref} className="ii1-guest-gate__btn ii1-guest-gate__btn--primary">
            Sign up
          </Link>
          <Link href={signInHref} className="ii1-guest-gate__btn">
            Sign in
          </Link>
        </div>
        <button type="button" className="ii1-guest-gate__look" onClick={keepLooking}>
          Keep looking
        </button>
      </div>
    </div>
  );
}
