"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

/**
 * One sign-up ask for a signed-out visitor who starts scrolling
 * @esi or @doud on II.I or Vault. It does not come back.
 */
export function BrandProfileSignupAsk({ handle }: { handle: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let shown = false;
    const show = () => {
      if (shown) return;
      shown = true;
      setOpen(true);
      document.removeEventListener("scroll", onScroll, true);
    };
    const onScroll = (event: Event) => {
      const target = event.target;
      const top =
        target instanceof Element
          ? target.scrollTop
          : window.scrollY || document.documentElement.scrollTop || 0;
      if (top > 0) show();
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, true);
  }, []);

  if (!open) return null;

  const bare = handle.replace(/^@+/, "");
  const signUpHref = ii1WelcomeHref({ tab: "signup", next: `/u/${bare}` });

  return (
    <div
      className="ii1-guest-gate brand-profile-signup"
      role="dialog"
      aria-labelledby="brand-profile-signup-title"
    >
      <div className="ii1-guest-gate__card">
        <p id="brand-profile-signup-title" className="ii1-guest-gate__title">
          Sign up
        </p>
        <p className="ii1-guest-gate__lede">Sign up to keep going on this profile.</p>
        <div className="ii1-guest-gate__actions">
          <Link href={signUpHref} className="ii1-guest-gate__btn ii1-guest-gate__btn--primary">
            Sign up
          </Link>
        </div>
      </div>
    </div>
  );
}
