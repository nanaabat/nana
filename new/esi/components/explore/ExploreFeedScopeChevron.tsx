"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ii1WelcomeHref } from "@/lib/ii1/welcome-href";

type Scope = "all" | "following";

/** Compact For You / Following control for the phone top bar (beside +). */
export function ExploreFeedScopeChevron({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const scope: Scope = searchParams.get("scope") === "following" ? "following" : "all";
  const onHome = pathname === "/explore" || pathname === "/explore/";

  function hrefFor(next: Scope) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "all") params.delete("scope");
    else params.set("scope", "following");
    const q = params.toString();
    return q ? `/explore?${q}` : "/explore";
  }

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  if (!onHome) return null;

  return (
    <div className="ii1-scope-chevron" ref={wrapRef}>
      <button
        type="button"
        className={`ii1-phone-top__btn ii1-scope-chevron__btn${open ? " is-open" : ""}`}
        aria-label={scope === "following" ? "Following feed" : "For You feed"}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="ii1-scope-chevron__label">
          {scope === "following" ? "Following" : "For You"}
        </span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M6 9l6 6 6-6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      {open ? (
        <div id={menuId} className="ii1-scope-chevron__menu" role="menu">
          <Link
            href={hrefFor("all")}
            role="menuitem"
            className={`ii1-scope-chevron__item${scope === "all" ? " is-active" : ""}`}
            onClick={() => setOpen(false)}
          >
            For You
          </Link>
          <Link
            href={
              signedIn
                ? hrefFor("following")
                : ii1WelcomeHref({ tab: "signin", next: "/explore?scope=following" })
            }
            role="menuitem"
            className={`ii1-scope-chevron__item${scope === "following" ? " is-active" : ""}`}
            onClick={() => setOpen(false)}
          >
            Following
          </Link>
        </div>
      ) : null}
    </div>
  );
}
