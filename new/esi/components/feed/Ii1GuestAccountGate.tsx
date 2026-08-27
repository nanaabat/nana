"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

/** Guests can look briefly, then see Sign in / Sign up (Instagram-style). */
const SHOW_AFTER_MS = 4500;
/** Shared `/m/` feed: give time to see the seed before a dwell fallback. */
const SCROLL_FALLBACK_MS = 14000;
const LOOK_COUNT_KEY = "esi_ii1_guest_look_count";
const MAX_FREE_LOOKS = 1;
const DEFAULT_SCROLL_PX = 140;

export type Ii1GuestGateReveal = "timeout" | "scroll" | "immediate";

type Props = {
  signedIn: boolean;
  /** Path to return to after Sign in / Sign up, usually `/m/{id}`. */
  nextPath: string;
  /**
   * How the reminder appears.
   * - `timeout`: after a short delay (profile / sheet / process).
   * - `scroll`: after scroll depth (or long dwell). Shared `/m/` feed.
   * - `immediate`: caller already decided it is time.
   */
  reveal?: Ii1GuestGateReveal;
  /** Pixels scrolled (window or nearest scroller) before scroll reveal. */
  scrollThresholdPx?: number;
};

function scrollRootFor(el: HTMLElement | null): Element | Window {
  let node: HTMLElement | null = el?.parentElement ?? null;
  while (node) {
    const style = window.getComputedStyle(node);
    const oy = style.overflowY;
    if ((oy === "auto" || oy === "scroll" || oy === "overlay") && node.scrollHeight > node.clientHeight + 8) {
      return node;
    }
    node = node.parentElement;
  }
  return window;
}

function readScrollTop(root: Element | Window): number {
  if (root === window) {
    return window.scrollY || document.documentElement.scrollTop || 0;
  }
  return (root as Element).scrollTop;
}

/**
 * Bottom Sign in / Sign up reminder for guests.
 * Shared post stays readable; love, comment, Fork, and follow still need an account immediately.
 */
export function Ii1GuestAccountGate({
  signedIn,
  nextPath,
  reveal = "timeout",
  scrollThresholdPx = DEFAULT_SCROLL_PX,
}: Props) {
  const [open, setOpen] = useState(reveal === "immediate");
  const [anchorEl, setAnchorEl] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (signedIn) {
      setOpen(false);
      return;
    }
    if (typeof window === "undefined") return;

    if (reveal === "immediate") {
      setOpen(true);
      return;
    }

    if (reveal === "timeout") {
      const t = window.setTimeout(() => setOpen(true), SHOW_AFTER_MS);
      return () => window.clearTimeout(t);
    }

    // scroll reveal: wait for depth, with a long dwell fallback
    let shown = false;
    const show = () => {
      if (shown) return;
      shown = true;
      setOpen(true);
    };

    const root = scrollRootFor(anchorEl);
    const onScroll = () => {
      if (readScrollTop(root) >= scrollThresholdPx) show();
    };

    onScroll();
    root.addEventListener("scroll", onScroll, { passive: true });
    const fallback = window.setTimeout(show, SCROLL_FALLBACK_MS);

    return () => {
      root.removeEventListener("scroll", onScroll);
      window.clearTimeout(fallback);
    };
  }, [signedIn, nextPath, reveal, scrollThresholdPx, anchorEl]);

  if (signedIn) return null;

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
    <>
      <div ref={setAnchorEl} className="ii1-guest-gate-anchor" aria-hidden />
      {open ? (
        <div className="ii1-guest-gate" role="dialog" aria-labelledby="ii1-guest-gate-title">
          <div className="ii1-guest-gate__card">
            <p id="ii1-guest-gate-title" className="ii1-guest-gate__title">
              Keep going on II.I
            </p>
            <p className="ii1-guest-gate__lede">
              Sign in or Sign up to love, comment, Fork, and keep exploring.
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
      ) : null}
    </>
  );
}
